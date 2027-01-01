interface AdSlotProps {
  className?: string;
}

export function AdSlotHeader({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-header"
        className="w-full min-h-[72px] sm:min-h-[88px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-3 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Header sponsor slot · Keeps Student Partner 100% free for Classes 6–12
        </p>
      </div>
    </aside>
  );
}

export function AdSlotResults({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-results"
        className="w-full min-h-[90px] sm:min-h-[108px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-4 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Results display unit · Free quizzes & mock papers supported by ads
        </p>
      </div>
    </aside>
  );
}

export function AdSlotPdf({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-pdf"
        className="w-full min-h-[90px] sm:min-h-[108px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-4 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          PDF library ad unit · Unlimited watermark-free PDFs stay 100% free
        </p>
      </div>
    </aside>
  );
}

export function AdSlotTop({ className = '' }: AdSlotProps) {
  return <AdSlotHeader className={className} />;
}

export function AdSlotBottom({ className = '' }: AdSlotProps) {
  return <AdSlotResults className={className} />;
}
