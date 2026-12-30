import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MissedQuestion, StudentProgress } from '../types/study';

export const STUDENT_PROGRESS_KEY = 'sp_student_progress_v1';
export const XP_PER_CORRECT_ANSWER = 10;
export const XP_PER_FOCUS_SESSION = 40;

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCalendarDayDiff(fromKey: string, toKey: string): number {
  if (!fromKey || !toKey) return Infinity;
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return Infinity;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export const INITIAL_STUDENT_PROGRESS: StudentProgress = {
  xp: 0,
  streakDays: 0,
  lastStudyDate: '',
  lastQuestionDate: '',
  questionsAnswered: 0,
  correctAnswers: 0,
  rapidFireBest: 0,
  pomodorosCompleted: 0,
  unlockedBadges: [],
  studyDaysHistory: [],
  weakSpots: [],
};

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

function loadProgress(): StudentProgress {
  try {
    const raw = localStorage.getItem(STUDENT_PROGRESS_KEY);
    if (!raw) return INITIAL_STUDENT_PROGRESS;
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return INITIAL_STUDENT_PROGRESS;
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

export type MissedQuestionInput = Omit<MissedQuestion, 'missedAt' | 'attempts'>;

export function useStudentProgress() {
  const [progress, setProgress] = useState<StudentProgress>(() => loadProgress());

  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [progress]);

  const accuracy = useMemo(() => {
    if (progress.questionsAnswered <= 0) return 0;
    return Math.round((progress.correctAnswers / progress.questionsAnswered) * 100);
  }, [progress.correctAnswers, progress.questionsAnswered]);

  const upsertWeakSpotInList = (
    list: MissedQuestion[],
    entry: MissedQuestionInput
  ): MissedQuestion[] => {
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
  };

  const recordQuestionAttempt = useCallback(
    (opts: { isCorrect: boolean; missed?: MissedQuestionInput }) => {
      const today = getLocalDateKey();
      setProgress((prev) => {
        const nextAnswered = prev.questionsAnswered + 1;
        const nextCorrect = prev.correctAnswers + (opts.isCorrect ? 1 : 0);
        const nextXp = prev.xp + (opts.isCorrect ? XP_PER_CORRECT_ANSWER : 0);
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

  return {
    progress,
    accuracy,
    recordQuestionAttempt,
    recordFocusSessionComplete,
    recordRapidFireScore,
    recordWeakSpot,
    removeWeakSpot,
    unlockBadge,
  };
}
