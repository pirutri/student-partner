import { CBSE_MIDDLE_PAPERS } from './papers/cbseMiddlePapers';
import { CBSE_CLASS_9_10_PAPERS } from './papers/cbseClass9And10Papers';
import { CBSE_SENIOR_AND_STATE_PAPERS } from './papers/cbseSeniorAndStatePapers';
import type { OfficialPaper, OfficialQuestion, OfficialQuestionType } from './officialPaperTypes';

export type { OfficialPaper, OfficialQuestion, OfficialQuestionType };

export const OFFICIAL_PAPERS: OfficialPaper[] = [
  ...CBSE_MIDDLE_PAPERS,
  ...CBSE_CLASS_9_10_PAPERS,
  ...CBSE_SENIOR_AND_STATE_PAPERS,
];

export const OFFICIAL_BOARDS = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.board)));
export const OFFICIAL_CLASSES = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.classLevel)));
export const OFFICIAL_SUBJECTS = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.subject)));
