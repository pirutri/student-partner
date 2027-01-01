interface AdSlotProps {
  className?: string;
}

export function AdSlotTop({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-top"
        className="w-full min-h-[72px] sm:min-h-[88px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-3 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Top sponsor slot · Keeps Student Partner 100% free for Classes 6–12
        </p>
      </div>
    </aside>
  );
}

export function AdSlotMid({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-mid"
        className="w-full min-h-[88px] sm:min-h-[104px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-4 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Mid-page display unit · Free sample papers &amp; PDFs supported by ads
        </p>
      </div>
    </aside>
  );
}

export function AdSlotBottom({ className = '' }: AdSlotProps) {
  return (
    <aside aria-label="Advertisement" className={`no-print w-full ${className}`}>
      <div
        id="ad-slot-bottom"
        className="w-full min-h-[90px] sm:min-h-[108px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-4 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Footer display unit · Unlimited watermark-free PDFs &amp; quizzes stay 100% free
        </p>
      </div>
    </aside>
  );
}

export function AdSlotHeader({ className = '' }: AdSlotProps) {
  return <AdSlotTop className={className} />;
}

export function AdSlotResults({ className = '' }: AdSlotProps) {
  return <AdSlotBottom className={className} />;
}

export function AdSlotPdf({ className = '' }: AdSlotProps) {
  return <AdSlotMid className={className} />;
}
