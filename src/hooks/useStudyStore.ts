import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import type { ProPlanId, StudentProfile, VaultItem } from '../types/study';
import {
  getLocalDateKey,
  useStudentProgress,
  type MissedQuestionInput,
} from './useStudentProgress';

const STORAGE_KEYS = {
  account: 'sp_profile_v1',
  vault: 'sp_vault_v1',
  dark: 'sp_dark_mode_v1',
};

const TODAY = () => getLocalDateKey();

interface AccountPrefs {
  name: string;
  email: string;
  classLevel: string;
  board: string;
  isSignedIn: boolean;
  isPro: boolean;
  proPlan?: ProPlanId;
  streakFreezesLeft: number;
  dailyGenerationsUsed: number;
  dailyGenerationsDate: string;
  handwritingScansUsed: number;
}

const DEFAULT_ACCOUNT: AccountPrefs = {
  name: 'Guest Scholar',
  email: '',
  classLevel: 'Class 10',
  board: 'CBSE',
  isSignedIn: false,
  isPro: false,
  streakFreezesLeft: 0,
  dailyGenerationsUsed: 0,
  dailyGenerationsDate: TODAY(),
  handwritingScansUsed: 0,
};

const STARTER_VAULT: VaultItem[] = [
  {
    id: 'vault-welcome-1',
    kind: 'note',
    title: 'Quick Formula Sheet — Electricity',
    subject: 'Science',
    chapter: 'Electricity',
    classLevel: 'Class 10',
    createdAt: new Date().toISOString(),
    contentText:
      'V = I × R  |  P = V × I = I²R = V²/R  |  Series: R_eq = R₁ + R₂  |  Parallel: 1/R_eq = 1/R₁ + 1/R₂  |  Heat: H = I²Rt',
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function fireCelebrationConfetti() {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  confetti({
    particleCount: 70,
    spread: 65,
    origin: { y: 0.65 },
    colors: ['#4F46E5', '#10B981', '#F59E0B', '#818CF8'],
  });
}

export const FREE_DAILY_GENERATIONS = 5;
export const FREE_HANDWRITING_TRIAL_SCANS = 1;

export function useStudyStore() {
  const {
    progress,
    accuracy,
    recordQuestionAttempt,
    recordFocusSessionComplete,
    recordRapidFireScore,
    recordWeakSpot,
    removeWeakSpot,
    unlockBadge,
  } = useStudentProgress();

  const [account, setAccount] = useState<AccountPrefs>(() => {
    const saved = loadJson<Partial<AccountPrefs>>(STORAGE_KEYS.account, DEFAULT_ACCOUNT);
    const today = TODAY();
    const merged: AccountPrefs = {
      name: typeof saved.name === 'string' ? saved.name : DEFAULT_ACCOUNT.name,
      email: typeof saved.email === 'string' ? saved.email : DEFAULT_ACCOUNT.email,
      classLevel:
        typeof saved.classLevel === 'string' ? saved.classLevel : DEFAULT_ACCOUNT.classLevel,
      board: typeof saved.board === 'string' ? saved.board : DEFAULT_ACCOUNT.board,
      isSignedIn: Boolean(saved.isSignedIn),
      isPro: Boolean(saved.isPro),
      proPlan: saved.proPlan,
      streakFreezesLeft:
        typeof saved.streakFreezesLeft === 'number' ? saved.streakFreezesLeft : 0,
      dailyGenerationsUsed:
        saved.dailyGenerationsDate === today && typeof saved.dailyGenerationsUsed === 'number'
          ? saved.dailyGenerationsUsed
          : 0,
      dailyGenerationsDate: today,
      handwritingScansUsed:
        typeof saved.handwritingScansUsed === 'number' ? saved.handwritingScansUsed : 0,
    };
    return merged;
  });

  const [vault, setVault] = useState<VaultItem[]>(() =>
    loadJson<VaultItem[]>(STORAGE_KEYS.vault, STARTER_VAULT)
  );

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.dark);
    if (saved !== null) return saved === 'true';
    return false;
  });

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.account, JSON.stringify(account));
  }, [account]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify(vault));
  }, [vault]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.dark, String(isDark));
  }, [isDark]);

  const toggleDarkMode = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        unlockBadge('night_owl');
      }
      return next;
    });
  }, [unlockBadge]);

  const profile: StudentProfile = useMemo(
    () => ({
      ...account,
      xp: progress.xp,
      streakDays: progress.streakDays,
      lastStudyDate: progress.lastStudyDate,
      lastQuestionDate: progress.lastQuestionDate,
      questionsAnswered: progress.questionsAnswered,
      correctAnswers: progress.correctAnswers,
      rapidFireBest: progress.rapidFireBest,
      pomodorosCompleted: progress.pomodorosCompleted,
      unlockedBadges: progress.unlockedBadges,
      studyDaysHistory: progress.studyDaysHistory,
    }),
    [account, progress]
  );

  const weakSpots = progress.weakSpots;

  const canGenerate = useCallback(() => {
    if (account.isPro) return true;
    const today = TODAY();
    const used = account.dailyGenerationsDate === today ? account.dailyGenerationsUsed : 0;
    return used < FREE_DAILY_GENERATIONS;
  }, [account]);

  const consumeGeneration = useCallback(() => {
    const today = TODAY();
    setAccount((prev) => ({
      ...prev,
      dailyGenerationsDate: today,
      dailyGenerationsUsed:
        prev.dailyGenerationsDate === today ? prev.dailyGenerationsUsed + 1 : 1,
    }));
  }, []);

  const consumeHandwritingScan = useCallback(() => {
    setAccount((prev) => ({
      ...prev,
      handwritingScansUsed: prev.handwritingScansUsed + 1,
    }));
  }, []);

  const saveToVault = useCallback(
    (item: Omit<VaultItem, 'id' | 'createdAt'>) => {
      const newItem: VaultItem = {
        ...item,
        id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setVault((prev) => [newItem, ...prev]);
      showToast('Saved to Study Vault');
      return newItem;
    },
    [showToast]
  );

  const deleteFromVault = useCallback((id: string) => {
    setVault((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const signInLocal = useCallback(
    (name: string, email: string, classLevel: string, board: string) => {
      setAccount((prev) => ({
        ...prev,
        name: name.trim() || 'Student',
        email: email.trim(),
        classLevel,
        board,
        isSignedIn: true,
      }));
      showToast(`Welcome, ${name.trim() || 'Student'}!`);
    },
    [showToast]
  );

  const signOutLocal = useCallback(() => {
    setAccount((prev) => ({
      ...prev,
      isSignedIn: false,
    }));
    showToast('Signed out of local profile.');
  }, [showToast]);

  const activateProPreview = useCallback(
    (plan: ProPlanId) => {
      setAccount((prev) => ({
        ...prev,
        isPro: true,
        proPlan: plan,
        streakFreezesLeft: plan === 'session_2026_27' ? 10 : 2,
      }));
      fireCelebrationConfetti();
      const label =
        plan === 'session_2026_27'
          ? 'Full 2026-27 Session Pass'
          : plan === 'crash_30'
          ? '30-Day Exam Crash Pass'
          : 'Student Partner Pro';
      showToast(`${label} unlocked in preview mode!`);
    },
    [showToast]
  );

  const updateClassAndBoard = useCallback((classLevel: string, board: string) => {
    setAccount((prev) => ({ ...prev, classLevel, board }));
  }, []);

  const recordMissedQuestion = useCallback(
    (entry: MissedQuestionInput) => {
      recordWeakSpot(entry);
    },
    [recordWeakSpot]
  );

  const remainingFreeGenerations = Math.max(
    0,
    FREE_DAILY_GENERATIONS -
      (account.dailyGenerationsDate === TODAY() ? account.dailyGenerationsUsed : 0)
  );

  const freeHandwritingScansLeft = Math.max(
    0,
    FREE_HANDWRITING_TRIAL_SCANS - account.handwritingScansUsed
  );

  return {
    profile,
    accuracy,
    vault,
    weakSpots,
    missedQuestions: weakSpots,
    isDark,
    toast,
    remainingFreeGenerations,
    freeHandwritingScansLeft,
    showToast,
    toggleDarkMode,
    recordQuestionAttempt,
    recordFocusSessionComplete,
    recordRapidFireScore,
    recordMissedQuestion,
    clearMissedQuestion: removeWeakSpot,
    canGenerate,
    consumeGeneration,
    consumeHandwritingScan,
    saveToVault,
    deleteFromVault,
    signInLocal,
    signOutLocal,
    activateProPreview,
    updateClassAndBoard,
  };
}
