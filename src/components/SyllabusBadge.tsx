import { ShieldCheck } from 'lucide-react';

interface SyllabusBadgeProps {
  session?: string;
  isCustom?: boolean;
  className?: string;
}

export function SyllabusBadge({
  session = '2026-27',
  isCustom = false,
  className = '',
}: SyllabusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tracking-tight ${
        isCustom
          ? 'text-indigo-700 dark:text-indigo-300'
          : 'text-emerald-700 dark:text-emerald-400'
      } ${className}`}
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>
        {session} Official Syllabus{isCustom ? ' · Updated' : ''}
      </span>
    </span>
  );
}
