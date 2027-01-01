import type {
  AdaptiveDifficulty,
  AdaptiveQuestion,
  CheatSheet,
  FileAttachment,
  FlashcardDeck,
  GeneratedPaper,
  MissedQuestion,
  PdfLibraryDocument,
  PdfLibraryType,
  RapidFireApiQuestion,
  WeakDrill,
} from '../types/study';

export interface GenerateQuestionsPayload {
  classLevel: string;
  board: string;
  subject: string;
  chapter?: string;
  sourceText?: string;
  mode?: 'demo' | 'practice' | 'topic_drill' | 'top30' | 'mock_40' | 'mock_80';
  difficulty?: 'Easy' | 'Moderate' | 'Hard' | 'Mixed';
  totalMarks?: number;
  attachment?: FileAttachment | null;
  seenQuestions?: string[];
  randomSeed?: string;
  allowedChapters?: string[];
  deletedTopics?: string[];
}

export interface GenerateCheatSheetPayload {
  classLevel: string;
  board?: string;
  subject: string;
  chapter?: string;
  sourceText?: string;
  attachment?: FileAttachment | null;
}

async function postJson<T>(
  url: string,
  body: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(extraHeaders || {}) },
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
    board?: string;
    subject: string;
    topic?: string;
    sourceText?: string;
  }): Promise<FlashcardDeck> {
    return postJson<FlashcardDeck>('/api/generate-flashcards', payload);
  },

  generateWeakAreaDrill(
    missedQuestions: MissedQuestion[],
    board?: string,
    classLevel?: string
  ): Promise<WeakDrill> {
    return postJson<WeakDrill>('/api/weak-area-drill', { missedQuestions, board, classLevel });
  },

  generateRapidFire(payload: {
    board: string;
    classLevel: string;
    subject: string;
    chapter?: string;
    allowedChapters: string[];
    deletedTopics: string[];
    seenQuestions?: string[];
    randomSeed?: string;
  }): Promise<{ questions: RapidFireApiQuestion[]; session: string }> {
    return postJson('/api/rapid-fire', payload);
  },

  generateAdaptiveQuestion(payload: {
    board: string;
    classLevel: string;
    subject: string;
    chapter?: string;
    allowedChapters: string[];
    deletedTopics: string[];
    difficulty: AdaptiveDifficulty;
    focusConcept?: string;
    seenQuestions?: string[];
    randomSeed?: string;
  }): Promise<AdaptiveQuestion> {
    return postJson('/api/adaptive-question', payload);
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

  async fetchCustomSyllabus(): Promise<import('../data/masterSyllabus').CustomSyllabusStore> {
    const res = await fetch('/api/syllabus/custom');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Could not load custom syllabus.');
    }
    return data as import('../data/masterSyllabus').CustomSyllabusStore;
  },

  verifySyllabusAdmin(passcode: string): Promise<{
    ok: boolean;
    token: string;
    expiresInMs: number;
    usingEnvPassword: boolean;
  }> {
    return postJson('/api/syllabus/verify', { passcode });
  },

  autoConvertSyllabus(
    token: string,
    payload: {
      board: string;
      classLevel: string;
      subject: string;
      session: string;
      rawText: string;
      attachment?: FileAttachment | null;
    }
  ): Promise<{
    ok: boolean;
    override: import('../data/masterSyllabus').CustomSyllabusOverride;
    store: import('../data/masterSyllabus').CustomSyllabusStore;
  }> {
    return postJson(
      '/api/syllabus/auto-convert',
      {
        board: payload.board,
        classLevel: payload.classLevel,
        subject: payload.subject,
        session: payload.session,
        rawText: payload.rawText,
        attachment: payload.attachment
          ? {
              data: payload.attachment.data,
              mimeType: payload.attachment.mimeType,
              name: payload.attachment.name,
            }
          : undefined,
      },
      { Authorization: `Bearer ${token}` }
    );
  },

  async deleteCustomSyllabus(
    token: string,
    key: string
  ): Promise<{ ok: boolean; store: import('../data/masterSyllabus').CustomSyllabusStore }> {
    const res = await fetch('/api/syllabus/custom', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ key }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Could not revert syllabus override.');
    }
    return data as { ok: boolean; store: import('../data/masterSyllabus').CustomSyllabusStore };
  },

  generatePdfContent(payload: {
    pdfType: PdfLibraryType;
    board: string;
    classLevel: string;
    subject: string;
    chapter: string;
    allowedChapters: string[];
    deletedTopics: string[];
    seenQuestions?: string[];
    randomSeed?: string;
  }): Promise<PdfLibraryDocument> {
    return postJson<PdfLibraryDocument>('/api/generate-pdf-content', payload);
  },

  askMentor(payload: {
    message: string;
    language: 'english' | 'hinglish';
    board: string;
    classLevel: string;
    subject: string;
    activeView: string;
    weakSpots?: string[];
    questionContext?: string;
    lastError?: string;
  }): Promise<{
    reply: string;
    recommendedView: 'generator' | 'practice' | 'papers' | 'pdf-library' | 'vault' | 'dashboard';
    recommendedLabel: string;
    suggestedFollowUps: string[];
    session: string;
  }> {
    return postJson('/api/mentor', payload);
  },

  getProviderEndpoints() {
    return {
      gemini: '/api/generate-questions',
      cheatsheet: '/api/generate-cheatsheet',
      flashcards: '/api/generate-flashcards',
      weakCoach: '/api/weak-area-drill',
      gradeHandwriting: '/api/grade-handwriting',
      pdfContent: '/api/generate-pdf-content',
      mentor: '/api/mentor',
      customSyllabus: '/api/syllabus/custom',
      autoConvertSyllabus: '/api/syllabus/auto-convert',
    };
  },
};
