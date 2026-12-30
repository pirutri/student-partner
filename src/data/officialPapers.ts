import { OFFICIAL_PAPERS_PART_A } from './officialPapersPartA';
import { OFFICIAL_PAPERS_PART_B } from './officialPapersPartB';
import type { OfficialPaper, OfficialQuestion, OfficialQuestionType } from './officialPaperTypes';

export type { OfficialPaper, OfficialQuestion, OfficialQuestionType };

export const OFFICIAL_PAPERS: OfficialPaper[] = [
  ...OFFICIAL_PAPERS_PART_A,
  ...OFFICIAL_PAPERS_PART_B,
];

export const OFFICIAL_BOARDS = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.board)));
export const OFFICIAL_CLASSES = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.classLevel)));
export const OFFICIAL_SUBJECTS = Array.from(new Set(OFFICIAL_PAPERS.map((p) => p.subject)));
