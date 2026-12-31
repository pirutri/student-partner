export type AppView =
  | 'landing'
  | 'dashboard'
  | 'generator'
  | 'cheatsheet'
  | 'practice'
  | 'papers'
  | 'vault'
  | 'mock'
  | 'coach'
  | 'pdf-library'
  | 'syllabus-updater';

export type QuestionType =
  | 'MCQ'
  | 'Assertion-Reasoning'
  | 'Case-Study'
  | 'Short Answer'
  | 'Long Answer';

export type Difficulty = 'Easy' | 'Moderate' | 'Hard';

export interface ExamQuestion {
  id: string;
  section: string;
  type: QuestionType;
  marks: number;
  difficulty: Difficulty;
  topic: string;
  casePassage?: string;
  question: string;
  options: string[];
  correctIndex: number;
  answer: string;
  markingScheme: string[];
}

export interface GeneratedPaper {
  title: string;
  durationMinutes: number;
  totalMarks: number;
  generalInstructions: string[];
  questions: ExamQuestion[];
  meta?: {
    classLevel: string;
    board: string;
    subject: string;
    chapter: string;
    session?: string;
    generatedAt: string;
  };
}

export interface CheatSheet {
  title: string;
  summary: string;
  formulas: { label: string; expression: string; usage: string }[];
  keyDatesAndFacts: { key: string; detail: string }[];
  definitions: { term: string; meaning: string }[];
  memoryTricks: string[];
  examTips: string[];
  meta?: {
    classLevel: string;
    subject: string;
    chapter: string;
    generatedAt: string;
  };
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint?: string;
  topic: string;
  subject?: string;
}

export interface FlashcardDeck {
  deckTitle: string;
  cards: Flashcard[];
}

export interface WeakDrill {
  drillTitle: string;
  focusSummary: string;
  questions: {
    id: string;
    topic: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    coachTip: string;
  }[];
}

export interface MissedQuestion {
  id: string;
  subject: string;
  topic: string;
  question: string;
  correctAnswer: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  missedAt: string;
  attempts: number;
}

export interface VaultItem {
  id: string;
  kind: 'note' | 'cheatsheet' | 'paper';
  title: string;
  subject: string;
  chapter: string;
  classLevel: string;
  createdAt: string;
  contentText?: string;
  cheatSheet?: CheatSheet;
  paper?: GeneratedPaper;
}

export interface AchievementBadge {
  id: string;
  name: string;
  description: string;
  requirement: string;
  unlockedAt?: string;
}

export interface StudentProgress {
  xp: number;
  streakDays: number;
  lastStudyDate: string;
  lastQuestionDate: string;
  questionsAnswered: number;
  correctAnswers: number;
  rapidFireBest: number;
  pomodorosCompleted: number;
  unlockedBadges: string[];
  studyDaysHistory: string[];
  weakSpots: MissedQuestion[];
}

export type ProPlanId = 'crash_30' | 'session_2026_27' | 'monthly' | 'annual';

export interface StudentProfile {
  name: string;
  email: string;
  classLevel: string;
  board: string;
  isSignedIn: boolean;
  isPro: boolean;
  proPlan?: ProPlanId;
  xp: number;
  streakDays: number;
  streakFreezesLeft: number;
  lastStudyDate: string;
  lastQuestionDate: string;
  questionsAnswered: number;
  correctAnswers: number;
  rapidFireBest: number;
  pomodorosCompleted: number;
  dailyGenerationsUsed: number;
  dailyGenerationsDate: string;
  handwritingScansUsed: number;
  unlockedBadges: string[];
  studyDaysHistory: string[];
}

export interface SamplePaper {
  id: string;
  title: string;
  classLevel: string;
  board: string;
  subject: string;
  totalMarks: number;
  durationMinutes: number;
  yearTag: string;
  blueprintSummary: string;
  questions: ExamQuestion[];
}

export interface FileAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 data URL
  sizeLabel: string;
}

export interface HandwritingGradeResult {
  marksAwarded: number;
  maxMarks: number;
  verdict: string;
  transcribedText: string;
  strengths: string[];
  missingKeywords: string[];
  presentationTips: string[];
  stepBreakdown: {
    step: string;
    awarded: string;
    comment: string;
  }[];
  idealAnswer: string;
}

export type AdaptiveDifficulty = 'Foundation' | 'Standard' | 'Competency / HOTS';

export interface RapidFireApiQuestion {
  id: string;
  subject: string;
  classLevel: string;
  topic: string;
  chapter?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AdaptiveQuestion {
  id: string;
  topic: string;
  difficulty: AdaptiveDifficulty;
  questionFormat: string;
  question: string;
  options: string[];
  correctIndex: number;
  ncertHint: string;
  keyRuleOrFormula: string;
  explanation: string;
}

export type PdfLibraryType = 'notes' | 'worksheet40' | 'top30';

export interface PdfNotesDocument {
  pdfType: 'notes';
  title: string;
  subtitle: string;
  summary: string;
  conceptHighlights: { heading: string; points: string[] }[];
  formulaTable: { name: string; formulaOrRule: string; unitOrCondition: string; usage: string }[];
  comparisonTable: {
    caption: string;
    headers: string[];
    rows: string[][];
  };
  diagramTitle: string;
  diagramFlowSteps: { label: string; detail: string }[];
  keyTerms: { term: string; definition: string }[];
  examTraps: string[];
  mnemonics: string[];
  meta: {
    board: string;
    classLevel: string;
    subject: string;
    chapter: string;
    session: string;
    generatedAt: string;
  };
}

export interface PdfWorksheetDocument {
  pdfType: 'worksheet40' | 'top30';
  title: string;
  subtitle: string;
  durationMinutes: number;
  totalMarks: number;
  generalInstructions: string[];
  questions: ExamQuestion[];
  meta: {
    board: string;
    classLevel: string;
    subject: string;
    chapter: string;
    session: string;
    generatedAt: string;
  };
}

export type PdfLibraryDocument = PdfNotesDocument | PdfWorksheetDocument;
