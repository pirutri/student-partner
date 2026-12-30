import { BSEB_MASTER_SYLLABUS } from './syllabus/bsebMaster.ts';
import { CBSE_CLASSES_11_TO_12 } from './syllabus/cbseClasses11to12.ts';
import { CBSE_CLASSES_6_TO_8 } from './syllabus/cbseClasses6to8.ts';
import { CBSE_CLASSES_9_TO_10 } from './syllabus/cbseClasses9to10.ts';
import { ICSE_MASTER_SYLLABUS } from './syllabus/icseMaster.ts';
import {
  MASTER_BOARDS,
  MASTER_CLASSES,
  STANDARD_80_COMPETENCY_SECTIONS,
  type BoardClassEntry,
  type CustomSyllabusOverride,
  type CustomSyllabusStore,
  type MasterBlueprintSection,
  type MasterSubjectSyllabus,
  type SyllabusBoard,
  type SyllabusClassLevel,
} from './syllabus/types.ts';

export type {
  BoardClassEntry,
  CustomSyllabusOverride,
  CustomSyllabusStore,
  MasterBlueprintSection,
  MasterSubjectSyllabus,
  SyllabusBoard,
  SyllabusClassLevel,
};

export { MASTER_BOARDS, MASTER_CLASSES };

export const DEFAULT_SYLLABUS_SESSION = '2026-27';

export const MASTER_SYLLABUS: BoardClassEntry[] = [
  ...CBSE_CLASSES_6_TO_8,
  ...CBSE_CLASSES_9_TO_10,
  ...CBSE_CLASSES_11_TO_12,
  ...ICSE_MASTER_SYLLABUS,
  ...BSEB_MASTER_SYLLABUS,
];

/**
 * Normalizes legacy board aliases (e.g. "State Board", "Bihar Board / State Board")
 * to canonical master syllabus board keys.
 */
export function normalizeBoardName(board: string): SyllabusBoard {
  const b = (board || '').trim().toLowerCase();
  if (b.includes('icse') || b.includes('isc') || b.includes('cisce')) {
    return 'ICSE';
  }
  if (b.includes('bihar') || b.includes('bseb') || b.includes('state')) {
    return 'Bihar Board (BSEB)';
  }
  return 'CBSE';
}

export function makeSyllabusOverrideKey(
  board: string,
  classLevel: string,
  subject: string
): string {
  return `${normalizeBoardName(board)}||${classLevel.trim()}||${subject.trim()}`;
}

export function mergeMasterWithCustom(
  customStore?: CustomSyllabusStore | null
): BoardClassEntry[] {
  const overrides = customStore?.overrides || {};
  const overrideList = Object.values(overrides);

  // Clone base entries with overrides applied
  const merged: BoardClassEntry[] = MASTER_SYLLABUS.map((entry) => ({
    ...entry,
    subjects: entry.subjects.map((subj) => {
      const key = makeSyllabusOverrideKey(entry.board, entry.classLevel, subj.subject);
      const ov = overrides[key];
      if (!ov) {
        return { ...subj, session: entry.session, isCustom: false };
      }
      return {
        ...subj,
        bookTitle: ov.bookTitle || subj.bookTitle,
        totalMarks: typeof ov.totalMarks === 'number' ? ov.totalMarks : subj.totalMarks,
        internalMarks:
          typeof ov.internalMarks === 'number' ? ov.internalMarks : subj.internalMarks,
        durationMinutes:
          typeof ov.durationMinutes === 'number' ? ov.durationMinutes : subj.durationMinutes,
        patternSummary: ov.patternSummary || subj.patternSummary,
        chapters: Array.isArray(ov.chapters) && ov.chapters.length > 0 ? ov.chapters : subj.chapters,
        deletedTopics: Array.isArray(ov.deletedTopics) ? ov.deletedTopics : subj.deletedTopics,
        isCustom: true,
        session: ov.session || customStore?.activeSession || DEFAULT_SYLLABUS_SESSION,
        updatedAt: ov.updatedAt,
      };
    }),
  }));

  // Append any completely new board/class/subject overrides
  for (const ov of overrideList) {
    const normBoard = normalizeBoardName(ov.board);
    let bucket = merged.find(
      (e) => e.board === normBoard && e.classLevel === ov.classLevel
    );
    if (!bucket) {
      bucket = {
        board: normBoard,
        classLevel: ov.classLevel as SyllabusClassLevel,
        session: ov.session || DEFAULT_SYLLABUS_SESSION,
        subjects: [],
      };
      merged.push(bucket);
    }
    const existing = bucket.subjects.find(
      (s) => s.subject.toLowerCase() === ov.subject.toLowerCase()
    );
    if (!existing) {
      bucket.subjects.push({
        subject: ov.subject,
        bookTitle: ov.bookTitle,
        totalMarks: ov.totalMarks || 80,
        internalMarks: ov.internalMarks ?? 20,
        durationMinutes: ov.durationMinutes || 180,
        competencyRatio: '50% Competency · 20% MCQ · 30% Subjective',
        patternSummary:
          ov.patternSummary || 'Custom live syllabus · 50% Competency-Based Board Blueprint',
        sections: STANDARD_80_COMPETENCY_SECTIONS,
        chapters: ov.chapters,
        deletedTopics: ov.deletedTopics,
        isCustom: true,
        session: ov.session || customStore?.activeSession || DEFAULT_SYLLABUS_SESSION,
        updatedAt: ov.updatedAt,
      });
    }
  }

  return merged;
}

export function getMasterSubjects(
  syllabus: BoardClassEntry[],
  board: string,
  classLevel: string
): string[] {
  const normBoard = normalizeBoardName(board);
  const entry =
    syllabus.find((e) => e.board === normBoard && e.classLevel === classLevel) ||
    syllabus.find((e) => e.board === 'CBSE' && e.classLevel === classLevel) ||
    syllabus[0];
  return entry ? entry.subjects.map((s) => s.subject) : [];
}

export function getMasterSubjectEntry(
  syllabus: BoardClassEntry[],
  board: string,
  classLevel: string,
  subject: string
): MasterSubjectSyllabus | undefined {
  const normBoard = normalizeBoardName(board);
  const entry =
    syllabus.find((e) => e.board === normBoard && e.classLevel === classLevel) ||
    syllabus.find((e) => e.board === 'CBSE' && e.classLevel === classLevel);
  if (!entry) return undefined;
  return (
    entry.subjects.find((s) => s.subject.toLowerCase() === subject.toLowerCase()) ||
    entry.subjects.find((s) =>
      s.subject.toLowerCase().includes(subject.toLowerCase().split(' ')[0])
    )
  );
}

export function getMasterChapters(
  syllabus: BoardClassEntry[],
  board: string,
  classLevel: string,
  subject: string
): string[] {
  return getMasterSubjectEntry(syllabus, board, classLevel, subject)?.chapters || [];
}

export function getMasterDeletedTopics(
  syllabus: BoardClassEntry[],
  board: string,
  classLevel: string,
  subject: string
): string[] {
  return getMasterSubjectEntry(syllabus, board, classLevel, subject)?.deletedTopics || [];
}
