import { CheckCircle2, ChevronRight } from 'lucide-react';

interface GuidedStepBarProps {
  currentStep: 1 | 2 | 3;
  step2Label?: string;
  step3Label?: string;
  className?: string;
}

export function GuidedStepBar({
  currentStep,
  step2Label = 'Tap Start',
  step3Label = 'Solve & Download PDF',
  className = '',
}: GuidedStepBarProps) {
  const steps = [
    { num: 1, label: 'Pick Class & Subject' },
    { num: 2, label: step2Label },
    { num: 3, label: step3Label },
  ];

  return (
    <div
      aria-label="Study steps guide"
      className={`no-print rounded-2xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/25 px-4 py-3 ${className}`}
    >
      <ol className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm">
        {steps.map((step, idx) => {
          const done = currentStep > step.num;
          const active = currentStep === step.num;
          return (
            <li key={step.num} className="inline-flex items-center gap-2 sm:gap-3">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
                  done
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : active
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <span
                    className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {step.num}
                  </span>
                )}
                <span>
                  {step.num}. {step.label}
                </span>
              </span>
              {idx < steps.length - 1 && (
                <ChevronRight
                  aria-hidden="true"
                  className="w-4 h-4 text-slate-400 dark:text-slate-600 shrink-0"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
