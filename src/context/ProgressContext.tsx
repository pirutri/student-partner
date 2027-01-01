import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { MissedQuestion, StudentProgress } from '../types/study';
import {
  getCalendarDayDiff,
  getLocalDateKey,
  INITIAL_STUDENT_PROGRESS,
  STUDENT_PROGRESS_KEY,
  XP_PER_FOCUS_SESSION,
  type MissedQuestionInput,
} from '../hooks/useStudentProgress';

import { hashQuestionStem } from '../utils/academicEngine';

export const SEEN_QUESTIONS_KEY = 'seenQuestions';
export const ALL_SEEN_QUESTIONS_KEY = 'allSeenQuestions';
export const MAX_SEEN_PER_CHAPTER = 100;
export const XP_CORRECT_ANSWER = 10;
export const XP_ATTEMPT_ANSWER = 2;

export type SeenQuestionsMap = Record<string, string[]>;
export type SeenHashMap = Record<string, string[]>;

export function makeSeenChapterKey(
  board: string,
  classLevel: string,
  subject: string,
  chapter: string
): string {
  return [board, classLevel, subject, chapter || 'general']
    .map((part) => part.trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|');
}

export function generateRandomSeed(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeProgress(raw: unknown): StudentProgress {
  if (!raw || typeof raw !== 'object') return INITIAL_STUDENT_PROGRESS;
  const data = raw as Partial<StudentProgress>;
  return {
    xp: typeof data.xp === 'number' && Number.isFinite(data.xp) ? Math.max(0, data.xp) : 0,
    streakDays:
      typeof data.streakDays === 'number' && Number.isFinite(data.streakDays)
        ? Math.max(0, data.streakDays)
        : 0,
    lastStudyDate: typeof data.lastStudyDate === 'string' ? data.lastStudyDate : '',
    lastQuestionDate: typeof data.lastQuestionDate === 'string' ? data.lastQuestionDate : '',
    questionsAnswered:
      typeof data.questionsAnswered === 'number' && Number.isFinite(data.questionsAnswered)
        ? Math.max(0, data.questionsAnswered)
        : 0,
    correctAnswers:
      typeof data.correctAnswers === 'number' && Number.isFinite(data.correctAnswers)
        ? Math.max(0, data.correctAnswers)
        : 0,
    rapidFireBest:
      typeof data.rapidFireBest === 'number' && Number.isFinite(data.rapidFireBest)
        ? Math.max(0, data.rapidFireBest)
        : 0,
    pomodorosCompleted:
      typeof data.pomodorosCompleted === 'number' && Number.isFinite(data.pomodorosCompleted)
        ? Math.max(0, data.pomodorosCompleted)
        : 0,
    unlockedBadges: Array.isArray(data.unlockedBadges)
      ? data.unlockedBadges.filter((b): b is string => typeof b === 'string')
      : [],
    studyDaysHistory: Array.isArray(data.studyDaysHistory)
      ? data.studyDaysHistory.filter((d): d is string => typeof d === 'string')
      : [],
    weakSpots: Array.isArray(data.weakSpots)
      ? (data.weakSpots.filter(
          (w) => w && typeof w === 'object' && typeof (w as MissedQuestion).question === 'string'
        ) as MissedQuestion[])
      : [],
  };
}

function loadProgressFromStorage(): StudentProgress {
  try {
    const raw = localStorage.getItem(STUDENT_PROGRESS_KEY);
    if (!raw) return INITIAL_STUDENT_PROGRESS;
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return INITIAL_STUDENT_PROGRESS;
  }
}

function loadSeenHashesFromStorage(): SeenHashMap {
  try {
    const raw = localStorage.getItem(ALL_SEEN_QUESTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: SeenHashMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        clean[k] = v
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(-MAX_SEEN_PER_CHAPTER);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function loadSeenQuestionsFromStorage(): SeenQuestionsMap {
  try {
    const raw = localStorage.getItem(SEEN_QUESTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: SeenQuestionsMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        clean[k] = v
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(-MAX_SEEN_PER_CHAPTER);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function computeNextStreak(prevStreak: number, lastQuestionDate: string, today: string): number {
  if (!lastQuestionDate) return 1;
  if (lastQuestionDate === today) return Math.max(1, prevStreak);
  const diff = getCalendarDayDiff(lastQuestionDate, today);
  if (diff === 1) return prevStreak + 1;
  if (diff > 1) return 1;
  return Math.max(1, prevStreak);
}

function evaluateBadges(
  state: Pick<
    StudentProgress,
    'unlockedBadges' | 'questionsAnswered' | 'streakDays' | 'rapidFireBest' | 'pomodorosCompleted'
  >,
  extraBadgeId?: string
): string[] {
  const badges = new Set(state.unlockedBadges);
  if (state.questionsAnswered >= 1) badges.add('first_spark');
  if (state.streakDays >= 7) badges.add('streak_7');
  if (state.questionsAnswered >= 100) badges.add('crushed_100');
  if (state.rapidFireBest >= 150) badges.add('speed_demon');
  if (state.pomodorosCompleted >= 1) badges.add('focus_master');
  if (new Date().getHours() >= 21) badges.add('night_owl');
  if (extraBadgeId) badges.add(extraBadgeId);
  return Array.from(badges);
}

function upsertWeakSpotInList(
  list: MissedQuestion[],
  entry: MissedQuestionInput
): MissedQuestion[] {
  const normalized = entry.question.trim().toLowerCase();
  const existing = list.find((m) => m.question.trim().toLowerCase() === normalized);
  if (existing) {
    return list.map((m) =>
      m.question.trim().toLowerCase() === normalized
        ? {
            ...m,
            correctAnswer: entry.correctAnswer || m.correctAnswer,
            options: entry.options && entry.options.length > 0 ? entry.options : m.options,
            correctIndex:
              typeof entry.correctIndex === 'number' ? entry.correctIndex : m.correctIndex,
            explanation: entry.explanation || m.explanation,
            attempts: m.attempts + 1,
            missedAt: new Date().toISOString(),
          }
        : m
    );
  }
  return [
    {
      ...entry,
      missedAt: new Date().toISOString(),
      attempts: 1,
    },
    ...list.slice(0, 99),
  ];
}

export interface ProgressContextValue {
  progress: StudentProgress;
  accuracy: number;
  seenQuestions: SeenQuestionsMap;
  allSeenHashes: SeenHashMap;
  recordQuestionAttempt: (opts: { isCorrect: boolean; missed?: MissedQuestionInput }) => void;
  recordBonusXp: (points: number) => void;
  recordFocusSessionComplete: () => void;
  recordRapidFireScore: (score: number) => void;
  recordWeakSpot: (entry: MissedQuestionInput) => void;
  removeWeakSpot: (id: string) => void;
  unlockBadge: (badgeId: string) => void;
  getSeenQuestions: (chapterKey: string) => string[];
  getSeenHashes: (chapterKey: string) => string[];
  isQuestionSeen: (chapterKey: string, questionText: string) => boolean;
  recordSeenQuestions: (chapterKey: string, questions: string[]) => void;
  clearSeenQuestions: (chapterKey?: string) => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<StudentProgress>(() => loadProgressFromStorage());
  const [seenQuestions, setSeenQuestions] = useState<SeenQuestionsMap>(() =>
    loadSeenQuestionsFromStorage()
  );
  const [allSeenHashes, setAllSeenHashes] = useState<SeenHashMap>(() =>
    loadSeenHashesFromStorage()
  );

  // Persist progress immediately on every update for guest and signed-in students alike
  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Gracefully ignore storage quota issues
    }
  }, [progress]);

  // Persist seenQuestions stems (up to 100 per chapter) to prevent repetition permanently
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_QUESTIONS_KEY, JSON.stringify(seenQuestions));
    } catch {
      // Gracefully ignore storage quota issues
    }
  }, [seenQuestions]);

  // Persist compact hashed stem history (allSeenQuestions, up to 100 per chapter)
  useEffect(() => {
    try {
      localStorage.setItem(ALL_SEEN_QUESTIONS_KEY, JSON.stringify(allSeenHashes));
    } catch {
      // Gracefully ignore storage quota issues
    }
  }, [allSeenHashes]);

  // Sync across multiple browser tabs in real time
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STUDENT_PROGRESS_KEY && e.newValue) {
        try {
          setProgress(sanitizeProgress(JSON.parse(e.newValue)));
        } catch {
          // ignore malformed external event
        }
      } else if (e.key === SEEN_QUESTIONS_KEY && e.newValue) {
        setSeenQuestions(loadSeenQuestionsFromStorage());
      } else if (e.key === ALL_SEEN_QUESTIONS_KEY && e.newValue) {
        setAllSeenHashes(loadSeenHashesFromStorage());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const accuracy = useMemo(() => {
    if (progress.questionsAnswered <= 0) return 0;
    return Math.round((progress.correctAnswers / progress.questionsAnswered) * 100);
  }, [progress.correctAnswers, progress.questionsAnswered]);

  const recordQuestionAttempt = useCallback(
    (opts: { isCorrect: boolean; missed?: MissedQuestionInput }) => {
      const today = getLocalDateKey();
      setProgress((prev) => {
        const nextAnswered = prev.questionsAnswered + 1;
        const nextCorrect = prev.correctAnswers + (opts.isCorrect ? 1 : 0);
        // +10 XP for correct answer, +2 XP for attempting any question
        const nextXp = prev.xp + (opts.isCorrect ? XP_CORRECT_ANSWER : XP_ATTEMPT_ANSWER);
        const nextStreak = computeNextStreak(prev.streakDays, prev.lastQuestionDate, today);
        const nextHistory = prev.studyDaysHistory.includes(today)
          ? prev.studyDaysHistory
          : [...prev.studyDaysHistory.slice(-29), today];
        const nextWeakSpots =
          !opts.isCorrect && opts.missed
            ? upsertWeakSpotInList(prev.weakSpots, opts.missed)
            : prev.weakSpots;

        const nextBadges = evaluateBadges({
          unlockedBadges: prev.unlockedBadges,
          questionsAnswered: nextAnswered,
          streakDays: nextStreak,
          rapidFireBest: prev.rapidFireBest,
          pomodorosCompleted: prev.pomodorosCompleted,
        });

        return {
          ...prev,
          xp: nextXp,
          streakDays: nextStreak,
          lastStudyDate: today,
          lastQuestionDate: today,
          questionsAnswered: nextAnswered,
          correctAnswers: nextCorrect,
          unlockedBadges: nextBadges,
          studyDaysHistory: nextHistory,
          weakSpots: nextWeakSpots,
        };
      });
    },
    []
  );

  const recordBonusXp = useCallback((points: number) => {
    const safePoints = Math.max(0, Math.round(points));
    if (safePoints <= 0) return;
    const today = getLocalDateKey();
    setProgress((prev) => {
      const nextStreak = computeNextStreak(prev.streakDays, prev.lastQuestionDate, today);
      const nextHistory = prev.studyDaysHistory.includes(today)
        ? prev.studyDaysHistory
        : [...prev.studyDaysHistory.slice(-29), today];
      return {
        ...prev,
        xp: prev.xp + safePoints,
        streakDays: nextStreak,
        lastStudyDate: today,
        lastQuestionDate: today,
        studyDaysHistory: nextHistory,
      };
    });
  }, []);

  const recordFocusSessionComplete = useCallback(() => {
    setProgress((prev) => {
      const nextPomos = prev.pomodorosCompleted + 1;
      const nextXp = prev.xp + XP_PER_FOCUS_SESSION;
      const nextBadges = evaluateBadges({
        unlockedBadges: prev.unlockedBadges,
        questionsAnswered: prev.questionsAnswered,
        streakDays: prev.streakDays,
        rapidFireBest: prev.rapidFireBest,
        pomodorosCompleted: nextPomos,
      });

      return {
        ...prev,
        xp: nextXp,
        pomodorosCompleted: nextPomos,
        unlockedBadges: nextBadges,
      };
    });
  }, []);

  const recordRapidFireScore = useCallback((score: number) => {
    setProgress((prev) => {
      const nextBest = Math.max(prev.rapidFireBest, score);
      const nextBadges = evaluateBadges({
        unlockedBadges: prev.unlockedBadges,
        questionsAnswered: prev.questionsAnswered,
        streakDays: prev.streakDays,
        rapidFireBest: nextBest,
        pomodorosCompleted: prev.pomodorosCompleted,
      });
      return {
        ...prev,
        rapidFireBest: nextBest,
        unlockedBadges: nextBadges,
      };
    });
  }, []);

  const recordWeakSpot = useCallback((entry: MissedQuestionInput) => {
    setProgress((prev) => ({
      ...prev,
      weakSpots: upsertWeakSpotInList(prev.weakSpots, entry),
    }));
  }, []);

  const removeWeakSpot = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      weakSpots: prev.weakSpots.filter((m) => m.id !== id),
    }));
  }, []);

  const unlockBadge = useCallback((badgeId: string) => {
    setProgress((prev) =>
      prev.unlockedBadges.includes(badgeId)
        ? prev
        : { ...prev, unlockedBadges: [...prev.unlockedBadges, badgeId] }
    );
  }, []);

  const getSeenQuestions = useCallback(
    (chapterKey: string) => seenQuestions[chapterKey] || [],
    [seenQuestions]
  );

  const getSeenHashes = useCallback(
    (chapterKey: string) => allSeenHashes[chapterKey] || [],
    [allSeenHashes]
  );

  const isQuestionSeen = useCallback(
    (chapterKey: string, questionText: string) => {
      const hashes = allSeenHashes[chapterKey] || [];
      return hashes.includes(hashQuestionStem(questionText));
    },
    [allSeenHashes]
  );

  const recordSeenQuestions = useCallback((chapterKey: string, questions: string[]) => {
    if (!chapterKey || questions.length === 0) return;
    const cleaned = questions
      .map((q) => q.replace(/\s+/g, ' ').trim().slice(0, 180))
      .filter((q) => q.length >= 6);
    if (cleaned.length === 0) return;

    setSeenQuestions((prev) => {
      const existing = prev[chapterKey] || [];
      const seenLower = new Set(existing.map((s) => s.toLowerCase()));
      const next = [...existing];
      for (const q of cleaned) {
        const lower = q.toLowerCase();
        if (!seenLower.has(lower)) {
          seenLower.add(lower);
          next.push(q);
        }
      }
      return {
        ...prev,
        [chapterKey]: next.slice(-MAX_SEEN_PER_CHAPTER),
      };
    });

    setAllSeenHashes((prev) => {
      const existing = prev[chapterKey] || [];
      const set = new Set(existing);
      const next = [...existing];
      for (const q of cleaned) {
        const h = hashQuestionStem(q);
        if (!set.has(h)) {
          set.add(h);
          next.push(h);
        }
      }
      return {
        ...prev,
        [chapterKey]: next.slice(-MAX_SEEN_PER_CHAPTER),
      };
    });
  }, []);

  const clearSeenQuestions = useCallback((chapterKey?: string) => {
    if (!chapterKey) {
      setSeenQuestions({});
      setAllSeenHashes({});
      return;
    }
    setSeenQuestions((prev) => {
      const next = { ...prev };
      delete next[chapterKey];
      return next;
    });
    setAllSeenHashes((prev) => {
      const next = { ...prev };
      delete next[chapterKey];
      return next;
    });
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      accuracy,
      seenQuestions,
      allSeenHashes,
      recordQuestionAttempt,
      recordBonusXp,
      recordFocusSessionComplete,
      recordRapidFireScore,
      recordWeakSpot,
      removeWeakSpot,
      unlockBadge,
      getSeenQuestions,
      getSeenHashes,
      isQuestionSeen,
      recordSeenQuestions,
      clearSeenQuestions,
    }),
    [
      progress,
      accuracy,
      seenQuestions,
      allSeenHashes,
      recordQuestionAttempt,
      recordBonusXp,
      recordFocusSessionComplete,
      recordRapidFireScore,
      recordWeakSpot,
      removeWeakSpot,
      unlockBadge,
      getSeenQuestions,
      getSeenHashes,
      isQuestionSeen,
      recordSeenQuestions,
      clearSeenQuestions,
    ]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used inside ProgressProvider');
  }
  return ctx;
}
