import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, PlayCircle, Share2, Unlock } from 'lucide-react';
import { getActiveAcademicSession } from '../utils/academicEngine';

const REWARDED_UNLOCKS_KEY = 'sp_rewarded_unlocks_v1';

interface UnlockState {
  unlocked: Record<string, boolean>;
  shares: Record<string, number>;
}

function loadUnlockState(): UnlockState {
  try {
    const raw = localStorage.getItem(REWARDED_UNLOCKS_KEY);
    if (!raw) return { unlocked: {}, shares: {} };
    const parsed = JSON.parse(raw) as Partial<UnlockState>;
    return {
      unlocked: parsed.unlocked && typeof parsed.unlocked === 'object' ? parsed.unlocked : {},
      shares: parsed.shares && typeof parsed.shares === 'object' ? parsed.shares : {},
    };
  } catch {
    return { unlocked: {}, shares: {} };
  }
}

function saveUnlockState(next: UnlockState): void {
  try {
    localStorage.setItem(REWARDED_UNLOCKS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

interface RewardedUnlockCardProps {
  rewardId: 'extra_mock_2' | 'topper_notes_pdf';
  title: string;
  description: string;
  unlockedLabel: string;
  onUnlockedAction: () => void;
  onShowToast?: (msg: string) => void;
  className?: string;
}

export function RewardedUnlockCard({
  rewardId,
  title,
  description,
  unlockedLabel,
  onUnlockedAction,
  onShowToast,
  className = '',
}: RewardedUnlockCardProps) {
  const [state, setState] = useState<UnlockState>(() => loadUnlockState());
  const [watchingAd, setWatchingAd] = useState(false);
  const [adSecondsLeft, setAdSecondsLeft] = useState(5);

  const isUnlocked = Boolean(state.unlocked[rewardId]);
  const shareCount = state.shares[rewardId] || 0;

  useEffect(() => {
    if (!watchingAd) return;
    if (adSecondsLeft <= 0) {
      setWatchingAd(false);
      setState((prev) => {
        const next: UnlockState = {
          unlocked: { ...prev.unlocked, [rewardId]: true },
          shares: prev.shares,
        };
        saveUnlockState(next);
        return next;
      });
      onShowToast?.(`${title} unlocked for free!`);
      return;
    }
    const id = window.setTimeout(() => setAdSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [watchingAd, adSecondsLeft, rewardId, title, onShowToast]);

  const handleShareUnlock = () => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://studentpartner.app';
    const session = getActiveAcademicSession();
    const msg = `FREE ${session} Board Exam Papers, 60s Rapid Fire & Master Notes PDFs on Student Partner!\nCheck it out here: ${origin}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');

    setState((prev) => {
      const nextCount = (prev.shares[rewardId] || 0) + 1;
      const unlockedNow = nextCount >= 2;
      const next: UnlockState = {
        unlocked: unlockedNow ? { ...prev.unlocked, [rewardId]: true } : prev.unlocked,
        shares: { ...prev.shares, [rewardId]: nextCount },
      };
      saveUnlockState(next);
      if (unlockedNow) {
        onShowToast?.(`${title} unlocked! Thanks for sharing with 2 friends!`);
      } else {
        onShowToast?.('1/2 WhatsApp share counted! Share with 1 more friend to unlock free.');
      }
      return next;
    });
  };

  if (isUnlocked) {
    return (
      <div
        className={`no-print rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Unlock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Unlocked Free
            </p>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onUnlockedAction}
          className="shrink-0 px-5 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          {unlockedLabel}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`no-print rounded-2xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-5 space-y-4 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Free Bonus Unlock
          </p>
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            {title}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{description}</p>
        </div>
      </div>

      {/* Rewarded Ad Slot Container */}
      <div
        id="rewarded-ad-slot"
        className="rounded-xl border border-dashed border-amber-400/70 dark:border-amber-700 bg-white/80 dark:bg-slate-900/70 px-4 py-3 text-center"
      >
        {watchingAd ? (
          <div className="space-y-2 py-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Sponsored Rewarded Ad
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white font-mono">
              Unlocking in {adSecondsLeft}s...
            </p>
            <div className="h-1.5 w-full max-w-xs mx-auto rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-1000"
                style={{ width: `${((5 - adSecondsLeft) / 5) * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-left">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-400 block">
                Rewarded Ad Slot
              </span>
              Unlock instantly for free — pick either option:
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdSecondsLeft(5);
                  setWatchingAd(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Watch Short Ad (5s)</span>
              </button>
              <button
                type="button"
                onClick={handleShareUnlock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>
                  Share in 2 Class Groups to Unlock Bonus Topper Paper &amp; Notes PDF ({Math.min(2, shareCount)}/2)
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
