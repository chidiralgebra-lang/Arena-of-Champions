import React from 'react';
import { ArrowLeft, Eye, Grid3X3, ListChecks, Zap } from 'lucide-react';
import { quizAudio } from '../utils/audio';

interface RoundIntroGateProps {
  round: 'round1' | 'round2' | 'round3';
  subtitle?: string;
  onReveal: () => void;
  onBack: () => void;
}

const ROUND_META: Record<
  'round1' | 'round2' | 'round3',
  {
    eyebrow: string;
    title: string;
    accentText: string;
    accentBorder: string;
    accentBg: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  round1: {
    eyebrow: 'Babak 1',
    title: 'Matriks Hitungan Cepat',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/40',
    accentBg: 'bg-amber-400/15',
    icon: Grid3X3,
  },
  round2: {
    eyebrow: 'Babak 2',
    title: 'Pilihan Ganda Berebut',
    accentText: 'text-sky-300',
    accentBorder: 'border-sky-400/40',
    accentBg: 'bg-sky-400/15',
    icon: ListChecks,
  },
  round3: {
    eyebrow: 'Babak 3',
    title: 'Soal Isian Rebutan',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/40',
    accentBg: 'bg-emerald-400/15',
    icon: Zap,
  },
};

export const RoundIntroGate: React.FC<RoundIntroGateProps> = ({
  round,
  onReveal,
  onBack,
}) => {
  const meta = ROUND_META[round];
  const Icon = meta.icon;

  const handleReveal = () => {
    quizAudio.unlockAndStartBgm();
    quizAudio.playReveal();
    onReveal();
  };

  const handleBack = () => {
    quizAudio.playClick();
    onBack();
  };

  return (
    <div className="flex min-h-[calc(100vh-4.5rem-72px)] flex-col items-center justify-end pb-1 sm:pb-2">
      {/* Slim Broadcast Lower-Third Bar — keeps 90%+ of the stage artwork completely unobstructed */}
      <div
        className={`animate-quiz-pop inline-flex max-w-full flex-wrap sm:flex-nowrap items-center justify-center gap-3 sm:gap-4 rounded-xl border ${meta.accentBorder} bg-[#070D19]/68 px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-[0_10px_36px_rgba(0,0,0,0.65)] backdrop-blur-md`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.accentBg} ${meta.accentText}`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>

          <div className="min-w-0 text-left">
            <p
              className={`text-[10px] font-bold uppercase tracking-[0.18em] leading-none ${meta.accentText}`}
            >
              {meta.eyebrow}
            </p>
            <h1 className="mt-0.5 truncate font-display text-lg sm:text-xl font-extrabold tracking-tight text-white leading-tight">
              {meta.title}
            </h1>
          </div>
        </div>

        <div className="hidden sm:block h-7 w-px bg-slate-600/60 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReveal}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs sm:text-sm font-extrabold text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.35)] transition-all duration-150 hover:bg-amber-300 active:scale-95 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Eye className="h-4 w-4" />
            <span>Tampilkan Soal</span>
          </button>

          <button
            type="button"
            onClick={handleBack}
            title="Kembali ke Beranda"
            aria-label="Kembali ke Beranda"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-600/75 bg-[#0E182B]/75 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Beranda</span>
          </button>
        </div>
      </div>
    </div>
  );
};
