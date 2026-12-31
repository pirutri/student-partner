interface AdSlotProps {
  className?: string;
}

export function AdSlotTop({ className = '' }: AdSlotProps) {
  return (
    <aside
      aria-label="Advertisement"
      className={`no-print w-full ${className}`}
    >
      <div
        id="ad-slot-top"
        className="w-full min-h-[76px] sm:min-h-[90px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-3 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sponsor slot · Keeps Student Partner 100% free for Classes 6–12
        </p>
      </div>
    </aside>
  );
}

export function AdSlotBottom({ className = '' }: AdSlotProps) {
  return (
    <aside
      aria-label="Advertisement"
      className={`no-print w-full ${className}`}
    >
      <div
        id="ad-slot-bottom"
        className="w-full min-h-[90px] sm:min-h-[110px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60 px-4 py-4 flex flex-col items-center justify-center text-center"
      >
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Display ad unit · Free study notes & mock papers supported by ads
        </p>
      </div>
    </aside>
  );
}
