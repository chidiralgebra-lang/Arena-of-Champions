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

/**
 * Evaluates a short-answer response for Round 3 with spelling-error tolerance.
 * - Purely numeric expected answers require exact numeric equivalence.
 * - Text answers accept responses with >= 75% similarity (default) across
 *   Damerau-Levenshtein distance, space/punctuation normalization, word-order
 *   matching, and classic Indonesian spelling variations (oe/u, dj/j, tj/c).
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
  const inputWords = fuzzyInput ? fuzzyInput.split(' ') : [];
  const inputNums = extractNumericTokens(normalizedInput);

  let bestSimilarity = 0;
  let bestVariant = rawVariants[0];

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

    const directSim = computeStringSimilarity(fuzzyInput, fuzzyExpected);
    const compactSim = computeStringSimilarity(compactInput, compactExpected);

    let sortedSim = 0;
    const expectedWords = fuzzyExpected.split(' ');
    if (inputWords.length >= 2 && inputWords.length === expectedWords.length) {
      const sortedInput = [...inputWords].sort().join(' ');
      const sortedExpected = [...expectedWords].sort().join(' ');
      sortedSim = computeStringSimilarity(sortedInput, sortedExpected);
    }

    const indoCompactInput = normalizeIndonesianSpelling(compactInput);
    const indoCompactExpected = normalizeIndonesianSpelling(compactExpected);
    const indoSim = computeStringSimilarity(indoCompactInput, indoCompactExpected);

    const variantSim = Math.max(directSim, compactSim, sortedSim, indoSim);

    if (variantSim > bestSimilarity) {
      bestSimilarity = variantSim;
      bestVariant = rawVariant;
    }
  }

  const passed = bestSimilarity + 1e-9 >= minSimilarity;
  const similarityPercent = Math.min(100, Math.round(bestSimilarity * 100));

  return {
    isCorrect: passed,
    isFuzzyMatch: passed,
    similarityPercent,
    matchedVariant: bestVariant,
  };
}

export function formatPrimaryAnswer(expectedAnswerSpec: string): string {
  const first = expectedAnswerSpec.split('|')[0]?.trim();
  return first || expectedAnswerSpec;
}
