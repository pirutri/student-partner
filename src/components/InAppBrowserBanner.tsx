import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const IN_APP_BROWSER_RE = /Instagram|WhatsApp/i;

export function InAppBrowserBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    if (IN_APP_BROWSER_RE.test(navigator.userAgent)) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Browser recommendation"
      className="w-full bg-amber-500 text-slate-950 px-3 sm:px-4 py-2 text-xs font-semibold no-print"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <p className="leading-snug">
          Tap ••• at the top right → Open in Chrome so your progress, PDFs, and payments work
          properly.
        </p>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss banner"
          className="shrink-0 p-1 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
