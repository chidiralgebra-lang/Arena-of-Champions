/**
 * Normalizes mathematical and short-text answers for fair comparison.
 * Handles comma/dot decimals, whitespace, case insensitivity, unicode operators,
 * and multiple accepted answers separated by `|`.
 */
export function normalizeAnswerToken(raw: string): string {
  let s = raw.trim().toLowerCase();
  // Normalize unicode minus, multiplication, division, and spaces
  s = s
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/\s+/g, ' ');

  // Normalize Indonesian decimal comma to dot when surrounded by digits (e.g. 2,5 -> 2.5)
  s = s.replace(/(\d),(\d)/g, '$1.$2');

  // Strip spaces around basic math symbols so "2x + 3" matches "2x+3"
  s = s.replace(/\s*([+\-*/=^(),])\s*/g, '$1');

  return s;
}

function tryParseNumeric(token: string): number | null {
  // Exact simple fraction e.g. -3/4
  const fracMatch = token.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }
  // Plain decimal/integer
  if (/^-?\d+(?:\.\d+)?$/.test(token)) {
    const val = Number(token);
    if (Number.isFinite(val)) return val;
  }
  return null;
}

export function isAnswerCorrect(userInput: string, expectedAnswerSpec: string): boolean {
  const normalizedInput = normalizeAnswerToken(userInput);
  if (!normalizedInput) return false;

  const acceptedVariants = expectedAnswerSpec
    .split('|')
    .map((part) => normalizeAnswerToken(part))
    .filter(Boolean);

  for (const variant of acceptedVariants) {
    if (normalizedInput === variant) {
      return true;
    }
    const inputNum = tryParseNumeric(normalizedInput);
    const expectedNum = tryParseNumeric(variant);
    if (inputNum !== null && expectedNum !== null) {
      if (Math.abs(inputNum - expectedNum) < 1e-6) {
        return true;
      }
    }
  }

  return false;
}

export interface AnswerEvaluation {
  isCorrect: boolean;
  isFuzzyMatch: boolean;
  similarityPercent: number;
  matchedVariant: string;
}

function normalizeFuzzyText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIndonesianSpelling(text: string): string {
  return text
    .replace(/oe/g, 'u')
    .replace(/dj/g, 'j')
    .replace(/tj/g, 'c')
    .replace(/ch/g, 'kh');
}

function extractNumericTokens(text: string): string[] {
  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (!matches) return [];
  return matches.map((token) => {
    const normalized = token.replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? String(num) : normalized;
  });
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance:
 * counts insertions, deletions, substitutions, and adjacent transpositions as cost 1.
 */
function damerauLevenshteinDistance(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }

  return dp[lenA][lenB];
}

function computeStringSimilarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const dist = damerauLevenshteinDistance(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

function computeWordSimilarity(inputWord: string, expectedWord: string): number {
  if (!inputWord && !expectedWord) return 1;
  if (!inputWord || !expectedWord) return 0;
  if (inputWord === expectedWord) return 1;

  // Words containing numbers must match numerically/exactly (e.g. "1" vs "2" must never fuzzy-match)
  if (/\d/.test(inputWord) || /\d/.test(expectedWord)) {
    return inputWord === expectedWord ? 1 : 0;
  }

  const directSim = computeStringSimilarity(inputWord, expectedWord);
  const indoInput = normalizeIndonesianSpelling(inputWord);
  const indoExpected = normalizeIndonesianSpelling(expectedWord);
  const indoSim = computeStringSimilarity(indoInput, indoExpected);

  return Math.max(directSim, indoSim);
}

/**
 * Checks multi-word answers word-by-word.
 * Every single word MUST have accuracy strictly above `minSimilarity` (> 75%).
 * If any word is missing, extra, or <= 75% accurate, the whole answer is rejected.
 */
function evaluateMultiWordMatch(
  inputWords: string[],
  expectedWords: string[],
  minSimilarity: number
): { passed: boolean; minWordSimilarity: number } {
  const n = expectedWords.length;
  if (inputWords.length !== n || n === 0) {
    return { passed: false, minWordSimilarity: 0 };
  }

  const eps = 1e-9;

  // 1. Positional (in-order) per-word check
  let inOrderMin = 1;
  let inOrderAllPass = true;
  for (let i = 0; i < n; i++) {
    const sim = computeWordSimilarity(inputWords[i], expectedWords[i]);
    if (sim < inOrderMin) inOrderMin = sim;
    if (sim <= minSimilarity + eps) {
      inOrderAllPass = false;
    }
  }
  if (inOrderAllPass) {
    return { passed: true, minWordSimilarity: inOrderMin };
  }

  // 2. Order-insensitive 1-to-1 bijection check (e.g. "Hatta Soekarno" vs "Soekarno Hatta"),
  // still requiring EVERY paired word to individually exceed minSimilarity (> 75%).
  if (n <= 6) {
    const simMatrix: number[][] = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => computeWordSimilarity(inputWords[i], expectedWords[j]))
    );
    const used = new Array<boolean>(n).fill(false);
    let bestMin = -1;

    const search = (row: number, currentMin: number): void => {
      if (currentMin <= bestMin) return;
      if (row === n) {
        bestMin = currentMin;
        return;
      }
      for (let col = 0; col < n; col++) {
        if (used[col]) continue;
        const sim = simMatrix[row][col];
        if (sim <= minSimilarity + eps) continue;
        used[col] = true;
        search(row + 1, Math.min(currentMin, sim));
        used[col] = false;
      }
    };

    search(0, 1);
    if (bestMin > minSimilarity + eps) {
      return { passed: true, minWordSimilarity: bestMin };
    }
  }

  return { passed: false, minWordSimilarity: inOrderMin };
}

/**
 * Evaluates a short-answer response for Round 3 with spelling-error tolerance.
 * - Purely numeric expected answers require exact numeric equivalence.
 * - Single-word text answers accept responses with >= 75% similarity.
 * - Multi-word text answers (> 1 word) are validated word-by-word:
 *   EVERY word must achieve accuracy strictly > 75%; if any word is wrong,
 *   the entire answer is rejected as incorrect.
 */
export function evaluateAnswerWithTolerance(
  userInput: string,
  expectedAnswerSpec: string,
  minSimilarity = 0.75
): AnswerEvaluation {
  const normalizedInput = normalizeAnswerToken(userInput);
  const rawVariants = expectedAnswerSpec
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);

  if (!normalizedInput || rawVariants.length === 0) {
    return {
      isCorrect: false,
      isFuzzyMatch: false,
      similarityPercent: 0,
      matchedVariant: rawVariants[0] || '',
    };
  }

  const fuzzyInput = normalizeFuzzyText(userInput);
  const compactInput = fuzzyInput.replace(/\s+/g, '');
  const inputWords = fuzzyInput ? fuzzyInput.split(' ').filter(Boolean) : [];
  const inputNums = extractNumericTokens(normalizedInput);

  let bestPassedSimilarity = -1;
  let bestPassedVariant = rawVariants[0];
  let bestFailedSimilarity = 0;
  let bestFailedVariant = rawVariants[0];

  for (const rawVariant of rawVariants) {
    const normalizedVariant = normalizeAnswerToken(rawVariant);
    if (!normalizedVariant) continue;

    // 1. Exact normalized match
    if (normalizedInput === normalizedVariant) {
      return {
        isCorrect: true,
        isFuzzyMatch: false,
        similarityPercent: 100,
        matchedVariant: rawVariant,
      };
    }

    // 2. Exact numeric / fraction equivalence
    const inputNum = tryParseNumeric(normalizedInput);
    const expectedNum = tryParseNumeric(normalizedVariant);
    if (expectedNum !== null) {
      if (inputNum !== null && Math.abs(inputNum - expectedNum) < 1e-6) {
        return {
          isCorrect: true,
          isFuzzyMatch: false,
          similarityPercent: 100,
          matchedVariant: rawVariant,
        };
      }
      // Pure numeric answers should not pass on spelling distance (e.g. 1946 vs 1945)
      continue;
    }

    // 3. Fuzzy text comparison
    const fuzzyExpected = normalizeFuzzyText(rawVariant);
    if (!fuzzyExpected) continue;

    if (fuzzyInput === fuzzyExpected) {
      return {
        isCorrect: true,
        isFuzzyMatch: false,
        similarityPercent: 100,
        matchedVariant: rawVariant,
      };
    }

    // Protect embedded numbers in text answers (e.g. "Perang Dunia 2" vs "Perang Dunia 1")
    const expectedNums = extractNumericTokens(normalizedVariant);
    if (expectedNums.length > 0 && expectedNums.join('|') !== inputNums.join('|')) {
      continue;
    }

    const compactExpected = fuzzyExpected.replace(/\s+/g, '');
    if (compactInput === compactExpected) {
      return {
        isCorrect: true,
        isFuzzyMatch: false,
        similarityPercent: 100,
        matchedVariant: rawVariant,
      };
    }

    const expectedWords = fuzzyExpected.split(' ').filter(Boolean);

    if (expectedWords.length > 1) {
      // Multi-word answer: EVERY word must individually achieve accuracy > 75%
      const multiCheck = evaluateMultiWordMatch(inputWords, expectedWords, minSimilarity);
      if (multiCheck.passed) {
        if (multiCheck.minWordSimilarity > bestPassedSimilarity) {
          bestPassedSimilarity = multiCheck.minWordSimilarity;
          bestPassedVariant = rawVariant;
        }
      } else if (multiCheck.minWordSimilarity > bestFailedSimilarity) {
        bestFailedSimilarity = multiCheck.minWordSimilarity;
        bestFailedVariant = rawVariant;
      }
    } else if (expectedWords.length === 1) {
      // Single-word answer: reject if user added extra unrelated words
      if (inputWords.length !== 1) {
        continue;
      }
      const wordSim = computeWordSimilarity(inputWords[0], expectedWords[0]);
      if (wordSim + 1e-9 >= minSimilarity) {
        if (wordSim > bestPassedSimilarity) {
          bestPassedSimilarity = wordSim;
          bestPassedVariant = rawVariant;
        }
      } else if (wordSim > bestFailedSimilarity) {
        bestFailedSimilarity = wordSim;
        bestFailedVariant = rawVariant;
      }
    }
  }

  if (bestPassedSimilarity >= 0) {
    const similarityPercent = Math.min(100, Math.round(bestPassedSimilarity * 100));
    return {
      isCorrect: true,
      isFuzzyMatch: similarityPercent < 100,
      similarityPercent,
      matchedVariant: bestPassedVariant,
    };
  }

  return {
    isCorrect: false,
    isFuzzyMatch: false,
    similarityPercent: Math.min(100, Math.round(bestFailedSimilarity * 100)),
    matchedVariant: bestFailedVariant,
  };
}

export function formatPrimaryAnswer(expectedAnswerSpec: string): string {
  const first = expectedAnswerSpec.split('|')[0]?.trim();
  return first || expectedAnswerSpec;
}
