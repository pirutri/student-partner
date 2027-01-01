import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import type { AppView } from '../types/study';
import { useSaarthi } from '../context/SaarthiContext';

interface TourStep {
  tourTarget: string;
  title: string;
  description: string;
  ctaLabel: string;
  targetView?: AppView;
  openMentor?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    tourTarget: 'papers',
    title: '1. Full 80-Mark Board Sample Papers',
    description:
      'Practice real 39-question CBSE, ICSE & Bihar Board papers with official step-by-step marking schemes and a timed Exam Mode.',
    ctaLabel: 'Open Papers',
    targetView: 'papers',
  },
  {
    tourTarget: 'rapid',
    title: '2. Rapid 60-Sec Exam Drill',
    description:
      'Fun 60-second MCQ sprints locked strictly to your 2026–27 chapter syllabus. Build streaks and earn combo XP daily!',
    ctaLabel: 'Start Rapid 60s',
    targetView: 'practice',
  },
  {
    tourTarget: 'pdfs',
    title: '3. Free Notes & Practice PDFs',
    description:
      'Pick any Class (6–12) and chapter to download crisp, print-ready Revision Notes, 40-Q Worksheets, and Top 30 Banks.',
    ctaLabel: 'Open PDF Library',
    targetView: 'pdf-library',
  },
  {
    tourTarget: 'mentor',
    title: '4. Free 24/7 AI Study Mentor',
    description:
      'Stuck on a hard question or unsure what to study next? Tap "Ask AI Mentor" anytime for easy English or Hinglish explanations.',
    ctaLabel: 'Try AI Mentor',
    openMentor: true,
  },
];

interface GuidedTourModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

export function GuidedTourModal({ open, onClose, onNavigate }: GuidedTourModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const { openSaarthiWithPrompt } = useSaarthi();

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      return;
    }
    const step = TOUR_STEPS[stepIdx];
    const el = document.querySelector(`[data-tour="${step.tourTarget}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-4', 'ring-amber-400', 'ring-offset-2', 'dark:ring-offset-slate-950', 'relative', 'z-40');
      return () => {
        el.classList.remove('ring-4', 'ring-amber-400', 'ring-offset-2', 'dark:ring-offset-slate-950', 'relative', 'z-40');
      };
    }
  }, [open, stepIdx]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="15-Second Guided Tour"
      className="no-print fixed inset-x-0 bottom-20 md:bottom-6 z-50 px-4 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-950/30 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              15-Second Guided Tour · Step {stepIdx + 1} of {TOUR_STEPS.length}
            </p>
            <h3 className="mt-1 font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
              {step.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided tour"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {step.description}
        </p>

        {/* Progress dots */}
        <div className="flex items-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.tourTarget}
              type="button"
              onClick={() => setStepIdx(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIdx
                  ? 'w-7 bg-indigo-600 dark:bg-indigo-400'
                  : idx < stepIdx
                    ? 'w-3 bg-emerald-500'
                    : 'w-3 bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (step.openMentor) {
                  openSaarthiWithPrompt('Guide me step-by-step on how to use Student Partner.');
                } else if (step.targetView) {
                  onNavigate(step.targetView);
                }
              }}
              className="px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
            >
              {step.ctaLabel}
            </button>
          </div>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Got It!</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-4 py-2 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
