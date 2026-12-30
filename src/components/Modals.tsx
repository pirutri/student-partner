import { useState } from 'react';
import { Check, Crown, LogOut, ShieldCheck, X } from 'lucide-react';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import type { StudentProfile } from '../types/study';

// Replace these empty strings with your real payment links later (e.g., Razorpay Payment Link, Stripe, UPI link)
const PAYMENT_LINKS = {
  monthly: '',
  annual: '',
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
  onClose,
  onActivatePreview,
}: {
  isPro: boolean;
  onClose: () => void;
  onActivatePreview: (plan: 'monthly' | 'annual') => void;
}) {
  const [plan, setPlan] = useState<'monthly' | 'annual'>('monthly');
  const [notice, setNotice] = useState<string | null>(null);

  const handleUpgradeClick = () => {
    const link = PAYMENT_LINKS[plan];
    if (link) {
      window.location.href = link;
      return;
    }
    setNotice(
      'Payment link not added yet. Paste your payment URL into PAYMENT_LINKS inside src/components/Modals.tsx when you are ready, or unlock Pro in local preview mode below.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Crown className="w-4 h-4" />
              <span>Student Partner Pro</span>
            </p>
            <h3 className="mt-1 font-display font-extrabold text-2xl text-slate-900 dark:text-white">
              Unlock your full exam edge
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close upgrade modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setPlan('monthly')}
            className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              plan === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Monthly · ₹99
          </button>
          <button
            type="button"
            onClick={() => setPlan('annual')}
            className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              plan === 'annual'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Annual · ₹999
          </button>
        </div>

        <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-200">
          {[
            'AI Study Vault: Save unlimited notes, cheat sheets & papers in folders with instant search',
            'Full-Length Custom Mock Exam Builder: 40-mark & 80-mark printable board-style PDFs with answer keys',
            'Personal AI Weak-Area Coach: Tracks missed questions and generates daily 5-minute corrective drills',
            'Unlimited daily AI generations & photo/PDF uploads',
            '2 monthly Streak Freezes so busy exam days never break your streak',
          ].map((feat) => (
            <li key={feat} className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{feat}</span>
            </li>
          ))}
        </ul>

        {notice && (
          <div className="mt-5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-3.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            {notice}
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          {isPro ? (
            <div className="w-full py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              Student Partner Pro is active on this device
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleUpgradeClick}
                className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  Upgrade to Pro ({plan === 'annual' ? '₹999/year' : '₹99/month'})
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onActivatePreview(plan);
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-xl border border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold transition-colors cursor-pointer"
              >
                Try Pro Features Free (Local Preview)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
