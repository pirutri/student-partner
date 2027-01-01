import {
  ArrowRight,
  Camera,
  FileDown,
  FileText,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useSaarthi } from '../context/SaarthiContext';
import type { AppView } from '../types/study';
import { getExamCountdown } from '../utils/academicEngine';

interface HomeToolkitSectionProps {
  onNavigate: (view: AppView) => void;
  onShowToast?: (msg: string) => void;
  className?: string;
}

export function AiMentorBannerCard({ className = '' }: { className?: string }) {
  const { openSaarthiWithPrompt } = useSaarthi();
  const countdown = getExamCountdown();

  const starterActions = [
    {
      label: '🧭 Guide Me Step-by-Step',
      prompt:
        'Guide me step-by-step on how to use Student Partner so I know where to start today.',
    },
    {
      label: `📅 Make My ${countdown.examYear} Exam Plan`,
      prompt: `Make my personalized 7-day ${countdown.examYear} exam plan using my Class, Board, and Weak Spots.`,
    },
    {
      label: '💡 Explain Any Chapter Simply',
      prompt:
        'Explain my most important chapter simply with 3 easy bullet points, key formulas, and a memory trick.',
    },
  ];

  return (
    <section
      data-tour="mentor"
      aria-label="Meet Your Free 24/7 AI Study Mentor"
      className={`rounded-3xl border border-indigo-200/80 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white p-6 sm:p-7 shadow-lg shadow-indigo-900/15 ${className}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-amber-200">
              <Sparkles className="w-4 h-4" />
              <span>Free 24/7 Doubt Solver</span>
            </span>
          </div>
          <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-tight">
            Meet Your Free 24/7 AI Study Mentor
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
            Stuck on a numerical, diagram, or where to begin? Get instant step-by-step NCERT
            answers in Simple English or Hinglish anytime — 100% free.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 lg:justify-end shrink-0">
          {starterActions.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => openSaarthiWithPrompt(item.prompt)}
              className="px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-amber-50 text-indigo-900 text-xs sm:text-sm font-bold shadow-sm transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeToolkitSection({
  onNavigate,
  onShowToast,
  className = '',
}: HomeToolkitSectionProps) {
  const { openSaarthiWithPrompt } = useSaarthi();
  const countdown = getExamCountdown();

  const tools = [
    {
      id: 'papers',
      tourKey: 'papers',
      title: `📄 ${countdown.examYear} Board Sample Papers`,
      desc: 'Full 80-mark papers with official marking schemes',
      icon: FileText,
      iconBg: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300',
      borderHover: 'hover:border-indigo-400 dark:hover:border-indigo-500',
      action: () => onNavigate('papers'),
    },
    {
      id: 'rapid',
      tourKey: 'rapid',
      title: '⚡ Rapid 60-Sec Exam Drill',
      desc: 'Beat the clock with daily non-repeating MCQs',
      icon: Zap,
      iconBg: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300',
      borderHover: 'hover:border-amber-400 dark:hover:border-amber-500',
      action: () => onNavigate('practice'),
    },
    {
      id: 'pdfs',
      tourKey: 'pdfs',
      title: '📥 Free Notes & Practice PDFs',
      desc: 'Download chapter revision sheets & worksheets',
      icon: FileDown,
      iconBg: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
      borderHover: 'hover:border-emerald-400 dark:hover:border-emerald-500',
      action: () => onNavigate('pdf-library'),
    },
    {
      id: 'grader',
      tourKey: 'grader',
      title: '📸 Handwritten Answer Checker',
      desc: 'Snap notebook photo & get board-examiner marks',
      icon: Camera,
      iconBg: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
      borderHover: 'hover:border-rose-400 dark:hover:border-rose-500',
      action: () => {
        onNavigate('papers');
        onShowToast?.('Open any paper and tap "Scan Handwritten Answer" on a 2–5 mark question!');
      },
    },
    {
      id: 'coach',
      tourKey: 'coach',
      title: '🎯 AI Weak-Area Coach',
      desc: 'Auto-saves your mistakes & trains you to fix them',
      icon: Target,
      iconBg: 'bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300',
      borderHover: 'hover:border-sky-400 dark:hover:border-sky-500',
      action: () => onNavigate('coach'),
    },
    {
      id: 'mentor',
      tourKey: 'mentor-card',
      title: '✨ 24/7 AI Study Mentor',
      desc: 'Instant doubt solver & study planner in English/Hinglish',
      icon: Sparkles,
      iconBg: 'bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300',
      borderHover: 'hover:border-violet-400 dark:hover:border-violet-500',
      action: () =>
        openSaarthiWithPrompt(
          'Hi! I want to start studying smarter for my upcoming exams. Where should I begin?'
        ),
    },
  ];

  return (
    <section aria-label="All-in-One Exam Toolkit" className={`space-y-5 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white">
            All-in-One Exam Toolkit
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Every study tool visible at a glance — tap any card to start free with zero sign-up.
          </p>
        </div>
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          6 Free Tools · No Paywalls
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              data-tour={tool.tourKey}
              onClick={tool.action}
              className={`group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex items-start justify-between gap-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${tool.borderHover}`}
            >
              <div className="flex items-start gap-4 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tool.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                    {tool.title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tool.desc}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                    <span>Try Free</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
