import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import type {
  MissedQuestion,
  StudentProfile,
  VaultItem,
} from '../types/study';

const STORAGE_KEYS = {
  profile: 'sp_profile_v1',
  vault: 'sp_vault_v1',
  missed: 'sp_missed_v1',
  dark: 'sp_dark_mode_v1',
};

const TODAY = () => new Date().toISOString().slice(0, 10);

const DEFAULT_PROFILE: StudentProfile = {
  name: 'Guest Scholar',
  email: '',
  classLevel: 'Class 10',
  board: 'CBSE',
  isSignedIn: false,
  isPro: false,
  xp: 120,
  streakDays: 3,
  streakFreezesLeft: 0,
  lastStudyDate: TODAY(),
  questionsAnswered: 12,
  correctAnswers: 10,
  rapidFireBest: 0,
  pomodorosCompleted: 0,
  dailyGenerationsUsed: 0,
  dailyGenerationsDate: TODAY(),
  unlockedBadges: ['first_spark'],
  studyDaysHistory: [TODAY()],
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

export function useStudyStore() {
  const [profile, setProfile] = useState<StudentProfile>(() => {
    const saved = loadJson<StudentProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
    const today = TODAY();
    if (saved.dailyGenerationsDate !== today) {
      return { ...saved, dailyGenerationsDate: today, dailyGenerationsUsed: 0 };
    }
    return saved;
  });

  const [vault, setVault] = useState<VaultItem[]>(() =>
    loadJson<VaultItem[]>(STORAGE_KEYS.vault, STARTER_VAULT)
  );

  const [missedQuestions, setMissedQuestions] = useState<MissedQuestion[]>(() =>
    loadJson<MissedQuestion[]>(STORAGE_KEYS.missed, [])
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
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify(vault));
  }, [vault]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.missed, JSON.stringify(missedQuestions));
  }, [missedQuestions]);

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
        setProfile((p) =>
          p.unlockedBadges.includes('night_owl')
            ? p
            : { ...p, unlockedBadges: [...p.unlockedBadges, 'night_owl'] }
        );
      }
      return next;
    });
  }, []);

  const awardActivity = useCallback(
    (opts: {
      xpDelta: number;
      answeredDelta?: number;
      correctDelta?: number;
      rapidFireScore?: number;
      pomodoroComplete?: boolean;
      badgeId?: string;
    }) => {
      const today = TODAY();
      setProfile((prev) => {
        const nextHistory = prev.studyDaysHistory.includes(today)
          ? prev.studyDaysHistory
          : [...prev.studyDaysHistory.slice(-29), today];

        let nextStreak = prev.streakDays;
        if (prev.lastStudyDate !== today) {
          const last = new Date(prev.lastStudyDate).getTime();
          const now = new Date(today).getTime();
          const diffDays = Math.round((now - last) / 86400000);
          if (diffDays === 1) nextStreak += 1;
          else if (diffDays > 1 && prev.streakFreezesLeft > 0) {
            nextStreak += 1;
          } else if (diffDays > 1) {
            nextStreak = 1;
          }
        }

        const nextAnswered = prev.questionsAnswered + (opts.answeredDelta || 0);
        const nextCorrect = prev.correctAnswers + (opts.correctDelta || 0);
        const nextRapidBest = Math.max(prev.rapidFireBest, opts.rapidFireScore || 0);
        const nextPomos = prev.pomodorosCompleted + (opts.pomodoroComplete ? 1 : 0);

        const badges = new Set(prev.unlockedBadges);
        if (nextAnswered >= 1) badges.add('first_spark');
        if (nextStreak >= 7) badges.add('streak_7');
        if (nextAnswered >= 100) badges.add('crushed_100');
        if (nextRapidBest >= 150) badges.add('speed_demon');
        if (nextPomos >= 1) badges.add('focus_master');
        if (new Date().getHours() >= 21) badges.add('night_owl');
        if (opts.badgeId) badges.add(opts.badgeId);

        return {
          ...prev,
          xp: prev.xp + opts.xpDelta,
          streakDays: nextStreak,
          lastStudyDate: today,
          questionsAnswered: nextAnswered,
          correctAnswers: nextCorrect,
          rapidFireBest: nextRapidBest,
          pomodorosCompleted: nextPomos,
          unlockedBadges: Array.from(badges),
          studyDaysHistory: nextHistory,
        };
      });
    },
    []
  );

  const recordMissedQuestion = useCallback(
    (entry: Omit<MissedQuestion, 'missedAt' | 'attempts'>) => {
      setMissedQuestions((prev) => {
        const existing = prev.find((m) => m.question === entry.question);
        if (existing) {
          return prev.map((m) =>
            m.question === entry.question
              ? { ...m, attempts: m.attempts + 1, missedAt: new Date().toISOString() }
              : m
          );
        }
        return [
          { ...entry, missedAt: new Date().toISOString(), attempts: 1 },
          ...prev.slice(0, 49),
        ];
      });
    },
    []
  );

  const clearMissedQuestion = useCallback((id: string) => {
    setMissedQuestions((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const canGenerate = useCallback(() => {
    if (profile.isPro) return true;
    const today = TODAY();
    const used = profile.dailyGenerationsDate === today ? profile.dailyGenerationsUsed : 0;
    return used < FREE_DAILY_GENERATIONS;
  }, [profile]);

  const consumeGeneration = useCallback(() => {
    const today = TODAY();
    setProfile((prev) => ({
      ...prev,
      dailyGenerationsDate: today,
      dailyGenerationsUsed:
        prev.dailyGenerationsDate === today ? prev.dailyGenerationsUsed + 1 : 1,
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
      awardActivity({ xpDelta: 15 });
      showToast('Saved to Study Vault (+15 XP)');
      return newItem;
    },
    [awardActivity, showToast]
  );

  const deleteFromVault = useCallback((id: string) => {
    setVault((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const signInLocal = useCallback(
    (name: string, email: string, classLevel: string, board: string) => {
      setProfile((prev) => ({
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
    setProfile((prev) => ({
      ...prev,
      isSignedIn: false,
    }));
    showToast('Signed out of local profile.');
  }, [showToast]);

  const activateProPreview = useCallback(
    (plan: 'monthly' | 'annual') => {
      setProfile((prev) => ({
        ...prev,
        isPro: true,
        proPlan: plan,
        streakFreezesLeft: 2,
      }));
      fireCelebrationConfetti();
      showToast('Student Partner Pro unlocked in preview mode!');
    },
    [showToast]
  );

  const updateClassAndBoard = useCallback((classLevel: string, board: string) => {
    setProfile((prev) => ({ ...prev, classLevel, board }));
  }, []);

  const remainingFreeGenerations = Math.max(
    0,
    FREE_DAILY_GENERATIONS -
      (profile.dailyGenerationsDate === TODAY() ? profile.dailyGenerationsUsed : 0)
  );

  return {
    profile,
    vault,
    missedQuestions,
    isDark,
    toast,
    remainingFreeGenerations,
    showToast,
    toggleDarkMode,
    awardActivity,
    recordMissedQuestion,
    clearMissedQuestion,
    canGenerate,
    consumeGeneration,
    saveToVault,
    deleteFromVault,
    signInLocal,
    signOutLocal,
    activateProPreview,
    updateClassAndBoard,
  };
}
