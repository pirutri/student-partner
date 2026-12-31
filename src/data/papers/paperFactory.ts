import type { OfficialPaper, OfficialQuestion } from '../officialPaperTypes';

export const AR_OPTIONS = [
  'Both A and R are true, and R is the correct explanation of A',
  'Both A and R are true, but R is not the correct explanation of A',
  'A is true, but R is false',
  'A is false, but R is true',
];

export type McqTuple = [
  question: string,
  options: [string, string, string, string],
  correctIdx: 0 | 1 | 2 | 3,
  reason: string
];

export type ArTuple = [
  assertion: string,
  reasonStatement: string,
  correctIdx: 0 | 1 | 2 | 3,
  explanation: string
];

export type SubjectiveTuple = [
  question: string,
  answer: string,
  steps: string[]
];

export type CaseTuple = [
  passage: string,
  question: string,
  answer: string,
  steps: string[]
];

export interface FullLengthPaperSpec {
  id: string;
  board: string;
  classLevel: string;
  subject: string;
  title: string;
  mcqs: McqTuple[]; // 16 MCQs (1m each = 16m)
  assertions: ArTuple[]; // 4 Assertion-Reason (1m each = 4m)
  vsas: SubjectiveTuple[]; // 6 VSA (2m each = 12m)
  sas: SubjectiveTuple[]; // 7 SA (3m each = 21m)
  las: SubjectiveTuple[]; // 3 LA (5m each = 15m)
  cases: CaseTuple[]; // 3 Case-Based (4m each = 12m)
}

export function buildFullLengthPaper(spec: FullLengthPaperSpec): OfficialPaper {
  const questions: OfficialQuestion[] = [];
  let qNo = 1;

  for (const [question, options, correctIdx, reason] of spec.mcqs) {
    questions.push({
      section: 'Section A',
      qNo: qNo++,
      type: 'MCQ',
      marks: 1,
      question,
      options: [...options],
      correctAnswer: options[correctIdx],
      markingScheme: [`[1 mark] ${reason}`],
    });
  }

  for (const [assertion, reasonStatement, correctIdx, explanation] of spec.assertions) {
    questions.push({
      section: 'Section A',
      qNo: qNo++,
      type: 'Assertion-Reason',
      marks: 1,
      question: `Assertion (A): ${assertion}\nReason (R): ${reasonStatement}`,
      options: [...AR_OPTIONS],
      correctAnswer: AR_OPTIONS[correctIdx],
      markingScheme: [`[1 mark] Option (${String.fromCharCode(97 + correctIdx)}): ${explanation}`],
    });
  }

  for (const [question, answer, steps] of spec.vsas) {
    questions.push({
      section: 'Section B',
      qNo: qNo++,
      type: 'VSA',
      marks: 2,
      question,
      options: [],
      correctAnswer: answer,
      markingScheme: steps,
    });
  }

  for (const [question, answer, steps] of spec.sas) {
    questions.push({
      section: 'Section C',
      qNo: qNo++,
      type: 'SA',
      marks: 3,
      question,
      options: [],
      correctAnswer: answer,
      markingScheme: steps,
    });
  }

  for (const [question, answer, steps] of spec.las) {
    questions.push({
      section: 'Section D',
      qNo: qNo++,
      type: 'LA',
      marks: 5,
      question,
      options: [],
      correctAnswer: answer,
      markingScheme: steps,
    });
  }

  for (const [passage, question, answer, steps] of spec.cases) {
    questions.push({
      section: 'Section E',
      qNo: qNo++,
      type: 'Case-Based',
      marks: 4,
      casePassage: passage,
      question,
      options: [],
      correctAnswer: answer,
      markingScheme: steps,
    });
  }

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

  return {
    id: spec.id,
    board: spec.board,
    classLevel: spec.classLevel,
    subject: spec.subject,
    title: spec.title,
    year: '2026-27',
    totalMarks,
    durationMinutes: 180,
    blueprintSummary:
      '39 Qs · 80 Marks · Sec A: 16 MCQ + 4 A-R (20m) · Sec B: 6 VSA (12m) · Sec C: 7 SA (21m) · Sec D: 3 LA (15m) · Sec E: 3 Case-Based (12m)',
    questions,
  };
}
