export type SyllabusBoard = 'CBSE' | 'ICSE' | 'Bihar Board (BSEB)';

export type SyllabusClassLevel =
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10'
  | 'Class 11'
  | 'Class 12';

export interface MasterBlueprintSection {
  section: string;
  questionType: string;
  count: number;
  marksEach: number;
  totalMarks: number;
  notes?: string;
}

export interface MasterSubjectSyllabus {
  subject: string;
  stream?: 'Core' | 'Science' | 'Commerce' | 'Arts' | 'Language' | 'Elective';
  bookTitle?: string;
  totalMarks: number;
  internalMarks: number;
  durationMinutes: number;
  competencyRatio: string;
  patternSummary: string;
  sections: MasterBlueprintSection[];
  chapters: string[];
  deletedTopics: string[];
  levels?: string[];
  isCustom?: boolean;
  session?: string;
  updatedAt?: string;
}

export interface BoardClassEntry {
  board: SyllabusBoard;
  classLevel: SyllabusClassLevel;
  session: string;
  subjects: MasterSubjectSyllabus[];
}

export interface CustomSyllabusOverride {
  key: string;
  board: string;
  classLevel: string;
  subject: string;
  session: string;
  bookTitle?: string;
  totalMarks?: number;
  internalMarks?: number;
  durationMinutes?: number;
  patternSummary?: string;
  chapters: string[];
  deletedTopics: string[];
  updatedAt: string;
  sourceNotes?: string;
}

export interface CustomSyllabusStore {
  version: number;
  activeSession: string;
  updatedAt: string;
  overrides: Record<string, CustomSyllabusOverride>;
}

export const MASTER_BOARDS: SyllabusBoard[] = [
  'CBSE',
  'ICSE',
  'Bihar Board (BSEB)',
];

export const MASTER_CLASSES: SyllabusClassLevel[] = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

export const STANDARD_80_COMPETENCY_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'Competency MCQs & Assertion-Reasoning',
    count: 20,
    marksEach: 1,
    totalMarks: 20,
    notes: '16 MCQs + 4 Assertion-Reasoning',
  },
  {
    section: 'Section B',
    questionType: 'Very Short Answer (VSA)',
    count: 6,
    marksEach: 2,
    totalMarks: 12,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer (SA)',
    count: 7,
    marksEach: 3,
    totalMarks: 21,
  },
  {
    section: 'Section D',
    questionType: 'Long Answer (LA)',
    count: 3,
    marksEach: 5,
    totalMarks: 15,
  },
  {
    section: 'Section E',
    questionType: 'Case-Study / Source-Based / Activity-Based',
    count: 3,
    marksEach: 4,
    totalMarks: 12,
  },
];

export const STANDARD_70_SCIENCE_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'MCQs & Assertion-Reasoning',
    count: 16,
    marksEach: 1,
    totalMarks: 16,
    notes: '12 MCQs + 4 Assertion-Reasoning',
  },
  {
    section: 'Section B',
    questionType: 'Very Short Answer (VSA)',
    count: 5,
    marksEach: 2,
    totalMarks: 10,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer (SA)',
    count: 7,
    marksEach: 3,
    totalMarks: 21,
  },
  {
    section: 'Section D',
    questionType: 'Case-Study / Passage-Based',
    count: 2,
    marksEach: 4,
    totalMarks: 8,
  },
  {
    section: 'Section E',
    questionType: 'Long Answer (LA)',
    count: 3,
    marksEach: 5,
    totalMarks: 15,
  },
];

export const STANDARD_80_MATH_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'MCQs & Assertion-Reasoning',
    count: 20,
    marksEach: 1,
    totalMarks: 20,
    notes: '18 MCQs + 2 Assertion-Reasoning',
  },
  {
    section: 'Section B',
    questionType: 'Very Short Answer (VSA)',
    count: 5,
    marksEach: 2,
    totalMarks: 10,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer (SA)',
    count: 6,
    marksEach: 3,
    totalMarks: 18,
  },
  {
    section: 'Section D',
    questionType: 'Long Answer (LA)',
    count: 4,
    marksEach: 5,
    totalMarks: 20,
  },
  {
    section: 'Section E',
    questionType: 'Case-Study / Real-Life Application',
    count: 3,
    marksEach: 4,
    totalMarks: 12,
  },
];

export const STANDARD_80_SST_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'MCQs & Assertion-Reasoning',
    count: 20,
    marksEach: 1,
    totalMarks: 20,
  },
  {
    section: 'Section B',
    questionType: 'Very Short Answer (VSA)',
    count: 4,
    marksEach: 2,
    totalMarks: 8,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer (SA)',
    count: 5,
    marksEach: 3,
    totalMarks: 15,
  },
  {
    section: 'Section D',
    questionType: 'Long Answer (LA)',
    count: 4,
    marksEach: 5,
    totalMarks: 20,
  },
  {
    section: 'Section E',
    questionType: 'Case-Based / Source-Based',
    count: 3,
    marksEach: 4,
    totalMarks: 12,
  },
  {
    section: 'Section F',
    questionType: 'Map Skill (History + Geography)',
    count: 1,
    marksEach: 5,
    totalMarks: 5,
  },
];

export const STANDARD_80_LANG_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'Reading Comprehension (Discursive & Case-Based)',
    count: 2,
    marksEach: 10,
    totalMarks: 20,
  },
  {
    section: 'Section B',
    questionType: 'Grammar & Creative Writing',
    count: 2,
    marksEach: 10,
    totalMarks: 20,
  },
  {
    section: 'Section C',
    questionType: 'Textbook Extracts, SA & LA',
    count: 6,
    marksEach: 6,
    totalMarks: 40,
    notes: 'Extract-based competency questions + Short & Long answers',
  },
];

export const STANDARD_80_COMMERCE_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'Objective MCQs & Assertion-Reasoning',
    count: 20,
    marksEach: 1,
    totalMarks: 20,
  },
  {
    section: 'Section B',
    questionType: 'Short Answer I (3 Marks)',
    count: 4,
    marksEach: 3,
    totalMarks: 12,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer II (4 Marks, Case-Based)',
    count: 6,
    marksEach: 4,
    totalMarks: 24,
  },
  {
    section: 'Section D',
    questionType: 'Long Answer / Practical Problems (6 Marks)',
    count: 4,
    marksEach: 6,
    totalMarks: 24,
  },
];

export const STANDARD_70_CS_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'MCQs & Assertion-Reasoning',
    count: 21,
    marksEach: 1,
    totalMarks: 21,
  },
  {
    section: 'Section B',
    questionType: 'Very Short Answer (VSA)',
    count: 7,
    marksEach: 2,
    totalMarks: 14,
  },
  {
    section: 'Section C',
    questionType: 'Short Answer (SQL / Python / Code Output)',
    count: 3,
    marksEach: 3,
    totalMarks: 9,
  },
  {
    section: 'Section D',
    questionType: 'Case-Based / Application',
    count: 4,
    marksEach: 4,
    totalMarks: 16,
  },
  {
    section: 'Section E',
    questionType: 'Long Answer (Data Handling / Networking)',
    count: 2,
    marksEach: 5,
    totalMarks: 10,
  },
];

export const BSEB_100_OBJECTIVE_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'Objective OMR MCQs (Attempt 50 out of 100)',
    count: 50,
    marksEach: 1,
    totalMarks: 50,
  },
  {
    section: 'Section B',
    questionType: 'Short Answer (Attempt 15 out of 30)',
    count: 15,
    marksEach: 2,
    totalMarks: 30,
  },
  {
    section: 'Section C',
    questionType: 'Long Answer (Attempt 4 out of 8)',
    count: 4,
    marksEach: 5,
    totalMarks: 20,
  },
];

export const BSEB_70_SCIENCE_SECTIONS: MasterBlueprintSection[] = [
  {
    section: 'Section A',
    questionType: 'Objective OMR MCQs (Attempt 35 out of 70)',
    count: 35,
    marksEach: 1,
    totalMarks: 35,
  },
  {
    section: 'Section B',
    questionType: 'Short Answer (Attempt 10 out of 20)',
    count: 10,
    marksEach: 2,
    totalMarks: 20,
  },
  {
    section: 'Section C',
    questionType: 'Long Answer (Attempt 3 out of 6)',
    count: 3,
    marksEach: 5,
    totalMarks: 15,
  },
];
