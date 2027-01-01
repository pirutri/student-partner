import { Share2 } from 'lucide-react';
import { getActiveAcademicSession } from '../utils/academicEngine';

interface WhatsAppShareButtonProps {
  title: string;
  subtitle?: string;
  label?: string;
  scoreText?: string;
  className?: string;
}

export function WhatsAppShareButton({
  title,
  subtitle = '',
  label = 'Challenge 3 Friends on WhatsApp to Beat My Score',
  scoreText = '',
  className = '',
}: WhatsAppShareButtonProps) {
  const session = getActiveAcademicSession();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://studentpartner.app';

  const message = scoreText
    ? [
        `🔥 Can you beat my score on Student Partner (${session})?`,
        `*${title}*`,
        `My Score: ${scoreText}`,
        subtitle ? subtitle : '',
        `Try the free quiz/paper now & challenge me back: ${origin}`,
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `Hey! Check out this FREE ${session} exam resource on Student Partner:`,
        `*${title}*`,
        subtitle ? subtitle : '',
        `Open, practice, or download the printable PDF free here: ${origin}`,
      ]
        .filter(Boolean)
        .join('\n');

  const href = `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`no-print inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap ${className}`}
    >
      <Share2 className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
