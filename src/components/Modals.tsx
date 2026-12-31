import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crown,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import type { ProPlanId, StudentProfile } from '../types/study';

// Replace these empty strings with your real one-time UPI / Razorpay Payment Links when ready
const PAYMENT_LINKS: Record<'crash_30' | 'session_2026_27', string> = {
  crash_30: '',
  session_2026_27: '',
};

const PASS_DETAILS = {
  crash_30: {
    id: 'crash_30' as const,
    name: '30-Day Exam Crash Pass',
    priceLabel: '₹99',
    durationLabel: 'One-time UPI · 30 days access',
    badge: 'Exam Sprint',
  },
  session_2026_27: {
    id: 'session_2026_27' as const,
    name: 'Full 2026-27 Session Pass',
    priceLabel: '₹199',
    durationLabel: 'One-time UPI · Full session till boards',
    badge: 'Best Value',
  },
};

export function AuthModal({
  profile,
  onClose,
  onSignIn,
  onSignOut,
}: {
  profile: StudentProfile;
  onClose: () => void;
  onSignIn: (name: string, email: string, classLevel: string, board: string) => void;
  onSignOut: () => void;
}) {
  const { boards, classes, normalizeBoard } = useMasterSyllabus();
  const [name, setName] = useState(profile.name === 'Guest Scholar' ? '' : profile.name);
  const [email, setEmail] = useState(profile.email);
  const [classLevel, setClassLevel] = useState(profile.classLevel);
  const [board, setBoard] = useState(() => normalizeBoard(profile.board));
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name to personalize your study profile.');
      return;
    }
    onSignIn(name, email, classLevel, board);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {profile.isSignedIn ? 'Student Profile' : 'Create Your Study Profile'}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Saved locally on this device so your streaks, vault, and weak areas stay ready.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Student Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Aarav Sharma"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Email (optional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Class
              </label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Board / Exam
              </label>
              <select
                value={board}
                onChange={(e) => setBoard(normalizeBoard(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {boards.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {profile.isSignedIn ? 'Save Profile Changes' : 'Save & Continue'}
          </button>

          {profile.isSignedIn && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <span>
            Your local profile saves everything privately in this browser. You can connect cloud
            sign-in later anytime.
          </span>
        </div>
      </div>
    </div>
  );
}

export function ProModal({
  isPro,
  studentName,
  classLevel,
  board,
  onClose,
  onActivatePreview,
}: {
  isPro: boolean;
  studentName?: string;
  classLevel?: string;
  board?: string;
  onClose: () => void;
  onActivatePreview: (plan: ProPlanId) => void;
}) {
  const [plan, setPlan] = useState<'crash_30' | 'session_2026_27'>('session_2026_27');
  const [notice, setNotice] = useState<string | null>(null);

  const selectedPass = PASS_DETAILS[plan];

  const handleUpgradeClick = () => {
    const link = PAYMENT_LINKS[plan];
    if (link) {
      window.location.href = link;
      return;
    }
    setNotice(
      'UPI / Payment link not added yet. Paste your one-time payment link into PAYMENT_LINKS inside src/components/Modals.tsx when ready, or try the Exam Pass in local preview mode below.'
    );
  };

  const parentMessage = encodeURIComponent(
    [
      `Hi Mom/Dad, I'm preparing for my ${classLevel || 'Board'} (${board || 'CBSE'}) 2026-27 exams on Student Partner${studentName && studentName !== 'Guest Scholar' ? ` (${studentName})` : ''}.`,
      `Can we please unlock the *${selectedPass.name} (${selectedPass.priceLabel} one-time UPI — no monthly subscription or auto-debit)*?`,
      `It checks photos of my handwritten notebook answers like a strict board examiner, predicts the Top 30 most likely 2026-27 chapter questions, and builds 40/80-mark printable mock papers with exact marking schemes.`,
      `App link: ${typeof window !== 'undefined' ? window.location.origin : 'https://student-partner.app'}`,
    ].join('\n\n')
  );
  const whatsappUrl = `https://wa.me/?text=${parentMessage}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Crown className="w-4 h-4" />
              <span>One-Time UPI Exam Passes · No Auto-Renewal</span>
            </p>
            <h3 className="mt-1 font-display font-extrabold text-2xl text-slate-900 dark:text-white leading-tight">
              Train like a Board Topper, not a chatbot
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Close upgrade modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-Time Exam Pass Cards */}
        <div className="grid sm:grid-cols-2 gap-3">
          {(['crash_30', 'session_2026_27'] as const).map((key) => {
            const item = PASS_DETAILS[key];
            const active = plan === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPlan(key);
                  setNotice(null);
                }}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                    {item.badge}
                  </span>
                  {key === 'session_2026_27' && (
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      Save 67%
                    </span>
                  )}
                </div>
                <p className="mt-1.5 font-display font-extrabold text-2xl text-slate-900 dark:text-white font-mono tabular-nums">
                  {item.priceLabel}{' '}
                  <span className="text-xs font-sans font-semibold text-slate-500 dark:text-slate-400">
                    one-time
                  </span>
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {item.name}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.durationLabel}
                </p>
              </button>
            );
          })}
        </div>

        {/* Visual Before & After Example of Board Examiner Grader */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
            See how the Board Examiner Grader saves marks (Real Example):
          </p>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            {/* Before */}
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-rose-700 dark:text-rose-400">
                  Your Notebook Photo
                </span>
                <span className="font-mono font-extrabold text-rose-600 dark:text-rose-400">
                  1.5 / 3
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed italic">
                &ldquo;Ohm&apos;s law says current depends on voltage. Formula is V = IR.&rdquo;
              </p>
              <div className="space-y-1 pt-1">
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Missing NCERT Keywords:</span>
                </p>
                <div className="flex flex-wrap gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                    Constant temperature
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                    Directly proportional
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
                    SI Unit: Ohm (Ω)
                  </span>
                </div>
              </div>
            </div>

            {/* After */}
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Topper Model Answer</span>
                </span>
                <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                  3 / 3
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                &ldquo;At <strong>constant temperature</strong>, current I is{' '}
                <strong>directly proportional</strong> to potential difference V (V = IR).{' '}
                <strong>SI unit of R is ohm (Ω).</strong>&rdquo;
              </p>
              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg px-2 py-1">
                Tip: Draw a straight-line V–I graph & box the formula for guaranteed full marks.
              </p>
            </div>
          </div>
        </div>

        <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
          {[
            'Unlimited Strict Board Examiner Handwritten Scans (step-wise marks, missing NCERT keywords & presentation tips)',
            'Top 30 Most Likely 2026-27 Exam Questions per chapter (Competency, Assertion-Reasoning & NCERT Exemplar)',
            'Full-Length 40 & 80-Mark Printable Mock Papers with official marking schemes',
            'Personal AI Weak-Area Coach turning wrong answers into 5-minute drills',
            'Unlimited daily AI generations & organized Study Vault folders',
          ].map((feat) => (
            <li key={feat} className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed text-xs sm:text-sm">{feat}</span>
            </li>
          ))}
        </ul>

        {notice && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-3.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            {notice}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {isPro ? (
            <div className="w-full py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              Your Student Partner Exam Pass is active on this device
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleUpgradeClick}
                className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  Unlock {selectedPass.name} ({selectedPass.priceLabel} via UPI)
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Request Pass from Parent on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  onActivatePreview(plan);
                  onClose();
                }}
                className="w-full min-h-[42px] rounded-xl border border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Try {selectedPass.name} Free (Local Preview)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
