import React, { useEffect, useMemo } from 'react';
import { Crown, Trophy, Sparkles, X, Building2 } from 'lucide-react';
import { Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { quizAudio } from '../utils/audio';

interface ChampionModalProps {
  isOpen: boolean;
  championTeams: Team[];
  institutionName: string;
  onClose: () => void;
}

const CONFETTI_COLORS = [
  '#FBBF24',
  '#FDE68A',
  '#F59E0B',
  '#FFFFFF',
  '#38BDF8',
  '#34D399',
];

export const ChampionModal: React.FC<ChampionModalProps> = ({
  isOpen,
  championTeams,
  institutionName,
  onClose,
}) => {
  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => {
        const angle = (i / 42) * Math.PI * 2;
        const spread = 140 + ((i * 53) % 280);
        return {
          id: i,
          left: `${8 + ((i * 23) % 84)}%`,
          top: `${6 + ((i * 11) % 28)}%`,
          tx: `${Math.round(Math.cos(angle) * spread)}px`,
          ty: `${Math.round(140 + ((i * 37) % 260))}px`,
          rot: `${(i % 2 === 0 ? 1 : -1) * (260 + ((i * 47) % 520))}deg`,
          delay: `${(i % 10) * 65}ms`,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          width: i % 3 === 0 ? 10 : 7,
          height: i % 3 === 0 ? 6 : 12,
        };
      }),
    []
  );

  useEffect(() => {
    if (!isOpen) {
      quizAudio.stopChampionCelebrationAudio();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        quizAudio.stopChampionCelebrationAudio();
        quizAudio.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      quizAudio.stopChampionCelebrationAudio();
    };
  }, []);

  if (!isOpen || championTeams.length === 0) return null;

  const primaryWinner = championTeams[0];
  const isTie = championTeams.length > 1;
  const totalScore =
    primaryWinner.scores.round1 +
    primaryWinner.scores.round2 +
    primaryWinner.scores.round3;
  const winnerNames = championTeams.map((t) => t.name).join(' & ');
  const primaryStyle = TEAM_COLOR_STYLES[primaryWinner.color];

  const handleClose = () => {
    quizAudio.stopChampionCelebrationAudio();
    quizAudio.playClick();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030712]/90 p-3 sm:p-5 lg:p-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="champion-modal-title"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-quiz-pop relative flex w-full max-w-6xl min-h-[82vh] max-h-[92vh] flex-col justify-between overflow-hidden rounded-3xl border-2 border-amber-400/65 bg-[#070D19] shadow-[0_0_90px_rgba(251,191,36,0.28)]"
      >
        {/* Linked Champion Celebration Background Image */}
        <img
          src="/assets/aistudio/Gemini_Generated_Image_ah488dah488dah48_8a9ce3ce.jpeg"
          alt="Latar Perayaan Para Juara"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Sculpted Top & Bottom Vignettes: keeps the central trophy & students crystal-clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-[#050A17]/90 via-[#050A17]/50 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#050A17]/95 via-[#050A17]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_32%,rgba(5,10,23,0.45)_100%)]"
        />

        {/* Celebratory Confetti Burst */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {confettiPieces.map((piece) => (
            <span
              key={piece.id}
              className="animate-confetti absolute rounded-xs"
              style={
                {
                  left: piece.left,
                  top: piece.top,
                  width: `${piece.width}px`,
                  height: `${piece.height}px`,
                  backgroundColor: piece.color,
                  animationDelay: piece.delay,
                  '--tx': piece.tx,
                  '--ty': piece.ty,
                  '--rot': piece.rot,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup tampilan juara"
          className="absolute right-4 top-4 z-30 inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-[#070D19]/75 px-3.5 py-2 text-xs font-semibold text-slate-100 backdrop-blur-md transition-colors hover:border-amber-300 hover:bg-[#0E1A33] hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <X className="h-4 w-4" />
          <span className="hidden sm:inline">Tutup</span>
        </button>

        {/* Top Ceremonial Title Zone (framed over starry sky above the trophy) */}
        <div className="relative z-20 flex flex-col items-center px-6 pt-7 sm:pt-9 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-[#070D19]/70 px-4 py-1.5 text-[11px] sm:text-xs font-bold tracking-[0.2em] text-amber-200 uppercase backdrop-blur-md shadow-lg">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Arena Para Juara · Pemenang Kompetisi</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          </div>

          <h2
            id="champion-modal-title"
            className="mt-3 font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.02] text-transparent bg-clip-text bg-gradient-to-b from-amber-50 via-amber-300 to-amber-500 drop-shadow-[0_6px_22px_rgba(0,0,0,0.95)]"
            style={{ textWrap: 'balance' }}
          >
            Selamat Kepada Para Juara
          </h2>
        </div>

        {/* Center Open Showcase Space (unobstructed view of the trophy & students) */}
        <div className="relative z-10 flex-1 min-h-[180px] sm:min-h-[250px]" aria-hidden="true" />

        {/* Bottom Winner Plaque (cleanly anchored over the lower marble floor) */}
        <div className="relative z-20 px-4 pb-5 sm:px-8 sm:pb-7">
          <div className="mx-auto w-full max-w-4xl rounded-2xl border border-amber-400/55 bg-[#070D19]/84 px-5 py-4 sm:px-7 sm:py-5 shadow-[0_14px_45px_rgba(0,0,0,0.8)] backdrop-blur-md">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              {/* Winner Identity */}
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.45)]">
                  <Crown className="h-8 w-8 sm:h-9 sm:w-9" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-[0.18em] text-amber-300">
                      <Trophy className="h-3.5 w-3.5" />
                      <span>{isTie ? 'Juara 1 Bersama' : 'Juara 1 · Peringkat Tertinggi'}</span>
                    </span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${primaryStyle.bg}`}
                      aria-hidden="true"
                    />
                  </div>

                  <p className="mt-0.5 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-none break-words drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    {winnerNames}
                  </p>

                  {institutionName.trim() && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-200/95">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{institutionName}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Score Summary + Back Button */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-700/70 pt-3 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 shrink-0">
                {!isTie && (
                  <div className="flex items-center gap-4 text-center">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Babak 1
                      </p>
                      <p className="font-mono-num text-base font-bold text-slate-100">
                        {primaryWinner.scores.round1}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Babak 2
                      </p>
                      <p className="font-mono-num text-base font-bold text-slate-100">
                        {primaryWinner.scores.round2}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Babak 3
                      </p>
                      <p className="font-mono-num text-base font-bold text-slate-100">
                        {primaryWinner.scores.round3}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-4">
                  <div className="rounded-xl border border-amber-400/45 bg-amber-400/12 px-4 py-2 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Total Skor
                    </p>
                    <p className="font-mono-num text-2xl sm:text-3xl font-extrabold leading-none text-amber-300">
                      {totalScore}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    className="rounded-xl bg-amber-400 px-4 py-3 text-xs sm:text-sm font-bold text-slate-950 shadow-lg transition-all duration-150 hover:bg-amber-300 active:scale-95 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    Kembali
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
