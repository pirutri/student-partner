import { ShieldCheck } from 'lucide-react';
import { getActiveAcademicSession } from '../utils/academicEngine';

interface SyllabusBadgeProps {
  session?: string;
  isCustom?: boolean;
  className?: string;
}

export function SyllabusBadge({
  session,
  isCustom = false,
  className = '',
}: SyllabusBadgeProps) {
  const activeSession = session || getActiveAcademicSession();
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
        {activeSession} Official Syllabus{isCustom ? ' · Updated' : ''}
      </span>
    </span>
  );
}
