import { Share2 } from 'lucide-react';

interface WhatsAppShareButtonProps {
  title: string;
  subtitle?: string;
  label?: string;
  className?: string;
}

export function WhatsAppShareButton({
  title,
  subtitle = '',
  label = 'Share Paper/PDF on WhatsApp with Friends',
  className = '',
}: WhatsAppShareButtonProps) {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://studentpartner.app';

  const message = [
    `Hey! Check out this FREE 2026–27 exam resource on Student Partner:`,
    `*${title}*`,
    subtitle ? `${subtitle}` : '',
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
      className={`no-print inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${className}`}
    >
      <Share2 className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
