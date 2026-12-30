export type OfficialQuestionType =
  | 'MCQ'
  | 'Assertion-Reason'
  | 'VSA'
  | 'SA'
  | 'LA'
  | 'Case-Based';

export interface OfficialQuestion {
  section: string;
  qNo: number;
  type: OfficialQuestionType;
  marks: number;
  casePassage?: string;
  question: string;
  options: string[];
  correctAnswer: string;
  markingScheme: string[];
}

export interface OfficialPaper {
  id: string;
  board: string;
  classLevel: string;
  subject: string;
  title: string;
  year: '2026-27';
  totalMarks: number;
  durationMinutes: number;
  blueprintSummary: string;
  questions: OfficialQuestion[];
}
