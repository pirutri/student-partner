import type {
  CheatSheet,
  FileAttachment,
  FlashcardDeck,
  GeneratedPaper,
  MissedQuestion,
  WeakDrill,
} from '../types/study';

export interface GenerateQuestionsPayload {
  classLevel: string;
  board: string;
  subject: string;
  chapter?: string;
  sourceText?: string;
  mode?: 'demo' | 'practice' | 'mock_40' | 'mock_80';
  difficulty?: 'Easy' | 'Moderate' | 'Hard' | 'Mixed';
  totalMarks?: number;
  attachment?: FileAttachment | null;
}

export interface GenerateCheatSheetPayload {
  classLevel: string;
  subject: string;
  chapter?: string;
  sourceText?: string;
  attachment?: FileAttachment | null;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const studyApi = {
  generateQuestions(payload: GenerateQuestionsPayload): Promise<GeneratedPaper> {
    return postJson<GeneratedPaper>('/api/generate-questions', {
      ...payload,
      attachment: payload.attachment
        ? {
            data: payload.attachment.data,
            mimeType: payload.attachment.mimeType,
            name: payload.attachment.name,
          }
        : undefined,
    });
  },

  generateCheatSheet(payload: GenerateCheatSheetPayload): Promise<CheatSheet> {
    return postJson<CheatSheet>('/api/generate-cheatsheet', {
      ...payload,
      attachment: payload.attachment
        ? {
            data: payload.attachment.data,
            mimeType: payload.attachment.mimeType,
            name: payload.attachment.name,
          }
        : undefined,
    });
  },

  generateFlashcards(payload: {
    classLevel: string;
    subject: string;
    topic?: string;
    sourceText?: string;
  }): Promise<FlashcardDeck> {
    return postJson<FlashcardDeck>('/api/generate-flashcards', payload);
  },

  generateWeakAreaDrill(missedQuestions: MissedQuestion[]): Promise<WeakDrill> {
    return postJson<WeakDrill>('/api/weak-area-drill', { missedQuestions });
  },

  gradeHandwriting(payload: {
    question: string;
    marks: number;
    markingScheme: string[];
    officialAnswer?: string;
    board?: string;
    subject?: string;
    attachment: FileAttachment;
  }): Promise<import('../types/study').HandwritingGradeResult> {
    return postJson('/api/grade-handwriting', {
      question: payload.question,
      marks: payload.marks,
      markingScheme: payload.markingScheme,
      officialAnswer: payload.officialAnswer,
      board: payload.board,
      subject: payload.subject,
      attachment: {
        data: payload.attachment.data,
        mimeType: payload.attachment.mimeType,
        name: payload.attachment.name,
      },
    });
  },

  getProviderEndpoints() {
    return {
      gemini: '/api/generate-questions',
      cheatsheet: '/api/generate-cheatsheet',
      flashcards: '/api/generate-flashcards',
      weakCoach: '/api/weak-area-drill',
      gradeHandwriting: '/api/grade-handwriting',
    };
  },
};
