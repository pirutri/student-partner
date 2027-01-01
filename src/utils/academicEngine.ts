/**
 * Autonomous Academic Session & Daily Question Rotation Engine
 * Automatically switches Indian academic session every April 1:
 *   Apr 1, 2026 – Mar 31, 2027 -> "2026-27"
 *   Apr 1, 2027 – Mar 31, 2028 -> "2027-28"
 */

export function getActiveAcademicSession(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endTwoDigit = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwoDigit}`;
}

export function getLocalCalendarDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfYear(date: Date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86400000));
}

export const DAILY_FOCUS_LENSES = [
  {
    index: 0,
    title: 'Real-life Competency & Numericals',
    instruction:
      'Focus heavily on real-life application scenarios, quantitative numericals, unit conversions, and practical problem solving.',
  },
  {
    index: 1,
    title: 'Assertion-Reasoning & NCERT Exemplar HOTS',
    instruction:
      'Focus heavily on tricky Assertion-Reasoning logic, misconceptions, and higher-order NCERT Exemplar conceptual twists.',
  },
  {
    index: 2,
    title: 'Case-Study & Diagram/Activity Analysis',
    instruction:
      'Focus heavily on NCERT lab activities, observation tables, graph/diagram interpretation, and source-based competency passages.',
  },
  {
    index: 3,
    title: 'Tricky Board PYQ Patterns',
    instruction:
      'Focus heavily on frequently repeated board exam question traps, compare-and-contrast prompts, and multi-step marking-scheme questions.',
  },
] as const;

export interface DailyRotationContext {
  dateKey: string;
  dayOfYear: number;
  session: string;
  seed: string;
  lensIndex: number;
  lensTitle: string;
  lensInstruction: string;
}

export function getDailyRotationContext(date: Date = new Date()): DailyRotationContext {
  const dateKey = getLocalCalendarDateKey(date);
  const dayOfYear = getDayOfYear(date);
  const session = getActiveAcademicSession(date);
  const lensIndex = dayOfYear % DAILY_FOCUS_LENSES.length;
  const lens = DAILY_FOCUS_LENSES[lensIndex];
  return {
    dateKey,
    dayOfYear,
    session,
    seed: `${dateKey}-d${dayOfYear}`,
    lensIndex,
    lensTitle: lens.title,
    lensInstruction: lens.instruction,
  };
}

/**
 * Fast deterministic string hash (FNV-1a 32-bit) for allSeenQuestions deduping
 */
export function hashQuestionStem(text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `q_${(hash >>> 0).toString(36)}`;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seedToNumber(seedStr: string): number {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/**
 * Deterministic Fisher-Yates shuffle keyed by date/session seed
 * Opening on Day 2 yields a fresh ordering compared to Day 1.
 */
export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  const rand = mulberry32(seedToNumber(seedStr));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Smoothly scrolls to a target element ID so students land directly on the first question.
 */
export function smoothScrollToElement(id: string, delayMs = 90): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, delayMs);
}

/**
 * Computes live countdown to Board & Annual Exams (Feb 15).
 * Automatically rolls over to the next exam year once the academic session rolls on April 1.
 */
export function getExamCountdown(now: Date = new Date()): {
  examYear: number;
  targetDateLabel: string;
  daysLeft: number;
  isOngoing: boolean;
} {
  const session = getActiveAcademicSession(now);
  const startYear = Number(session.slice(0, 4)) || now.getFullYear();
  const examYear = startYear + 1;
  const target = new Date(examYear, 1, 15, 9, 0, 0); // Feb 15
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffMs = startOfTarget.getTime() - startOfToday.getTime();
  const rawDays = Math.ceil(diffMs / 86400000);
  return {
    examYear,
    targetDateLabel: `Feb 15, ${examYear}`,
    daysLeft: Math.max(0, rawDays),
    isOngoing: rawDays <= 0,
  };
}

