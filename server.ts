import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '15mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [MODEL, 'gemini-2.5-flash', 'gemini-2.0-flash'];
const BUSY_ERROR_MESSAGE =
  'AI servers are busy right now—please tap Generate again in 5 seconds!';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorText(err: unknown): string {
  if (!err) return '';
  if (err instanceof Error) return `${err.name} ${err.message}`;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function isAuthError(err: unknown): boolean {
  const msg = getErrorText(err);
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    /\b403\b/.test(msg)
  );
}

function isTransientOverloadError(err: unknown): boolean {
  const msg = getErrorText(err).toLowerCase();
  const status = (err as { status?: number; code?: number })?.status;
  return (
    status === 503 ||
    status === 429 ||
    /\b503\b/.test(msg) ||
    /\b429\b/.test(msg) ||
    msg.includes('unavailable') ||
    msg.includes('resource_exhausted') ||
    msg.includes('high demand') ||
    msg.includes('overloaded')
  );
}

async function generateWithFallback(
  params: Omit<Parameters<typeof ai.models.generateContent>[0], 'model'>
) {
  let lastErr: unknown;

  for (let i = 0; i < FALLBACK_MODELS.length; i++) {
    const model = FALLBACK_MODELS[i];
    const maxAttempts = i === 0 ? 2 : 1; // retry primary once after 1.5s on 503/429

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model,
        });
      } catch (err) {
        lastErr = err;
        if (isAuthError(err)) {
          throw err;
        }
        const transient = isTransientOverloadError(err);
        if (attempt < maxAttempts && transient) {
          console.warn(`[Gemini] ${model} overloaded (attempt ${attempt}). Retrying in 1.5s...`);
          await sleep(1500);
          continue;
        }
        console.warn(`[Gemini] ${model} failed; trying next fallback model if available.`);
        break;
      }
    }
  }

  throw lastErr;
}

function ensureGeminiConfigured(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'AI generation requires a configured GEMINI_API_KEY in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  if (isAuthError(err)) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  if (isTransientOverloadError(err)) {
    return {
      status: 503,
      message: BUSY_ERROR_MESSAGE,
    };
  }
  return {
    status: 503,
    message: BUSY_ERROR_MESSAGE,
  };
}

function sanitizeJsonText(raw?: string): string {
  if (!raw) return '{}';
  let text = raw.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return text;
}

type ContentPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function buildMultimodalContents(
  prompt: string,
  attachment?: { data: string; mimeType: string; name?: string }
): string | ContentPart[] {
  if (!attachment || !attachment.data || !attachment.mimeType) {
    return prompt;
  }
  const cleanBase64 = attachment.data.includes(',')
    ? attachment.data.split(',')[1]
    : attachment.data;
  return [
    { inlineData: { mimeType: attachment.mimeType, data: cleanBase64 } },
    { text: prompt },
  ];
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', aiReady: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') });
});

app.post('/api/generate-questions', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      classLevel = 'Class 10',
      board = 'CBSE',
      subject = 'Science',
      chapter = '',
      sourceText = '',
      mode = 'practice',
      difficulty = 'Mixed',
      totalMarks = 20,
      attachment,
    } = req.body ?? {};

    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanSource = String(sourceText || '').slice(0, 12000).trim();
    const isDemo = mode === 'demo';
    const isMock = mode === 'mock_40' || mode === 'mock_80';

    if (!cleanChapter && !cleanSource && !attachment?.data) {
      res.status(400).json({ error: 'Provide a topic/chapter, paste notes, or attach an image/PDF.' });
      return;
    }

    const paperTargetMarks = mode === 'mock_80' ? 80 : mode === 'mock_40' ? 40 : Number(totalMarks) || 20;
    const blueprintInstructions = isDemo
      ? 'Generate EXACTLY 3 authentic exam questions: 1 MCQ (1 mark), 1 Assertion-Reasoning (1 mark), and 1 Short Answer (2 marks) with step-by-step marking-scheme answers.'
      : isMock
      ? `Generate a realistic, structured ${board} ${classLevel} ${subject} mock question paper targeting ${paperTargetMarks} marks across Sections A, B, C, D, and E (include 1-mark MCQs, Assertion-Reasoning, 2-mark Short Answers, 3-mark Short Answers, 4-mark Case-Study/Passage-based questions, and 5-mark Long Answers). Include at least ${mode === 'mock_80' ? '14' : '10'} varied, rigorous original questions whose marks represent a full board blueprint and sum closely to ${paperTargetMarks} marks (or scale clearly per section).`
      : `Generate 6 authentic ${board}-style exam questions covering: 2 MCQs (1 mark each), 1 Assertion-Reasoning (1 mark), 1 Case-Study/Passage-based question (4 marks), 1 Short Answer (3 marks), and 1 Long Answer (5 marks). Target difficulty: ${difficulty}.`;

    const prompt = [
      `You are a senior ${board} & competitive exam paper setter for Indian students.`,
      `Context: ${classLevel} · ${board} · ${subject}${cleanChapter ? ` · Topic/Chapter: ${cleanChapter}` : ''}.`,
      blueprintInstructions,
      cleanSource ? `Reference chapter text / student notes:\n"""\n${cleanSource}\n"""` : '',
      attachment?.data ? 'Also analyze the attached note image or PDF document carefully and base questions strictly on its concepts.' : '',
      'Every question MUST include: accurate board-level wording, explicit marks, difficulty (Easy, Moderate, or Hard), clear topic tag, and a concise step-by-step marking-scheme answer.',
      'For MCQs and Assertion-Reasoning questions, provide exactly 4 options and set correctIndex (0-3).',
      'For Case-Study questions, include a realistic 3-4 sentence passage in casePassage.',
      'For non-MCQ questions, leave options as an empty array and correctIndex as -1.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        systemInstruction:
          'Return strictly valid JSON matching the requested schema. Do not invent fake syllabus facts. Use clear textbook notation (Unicode symbols like², ³, →, Δ, π, √, θ where helpful).',
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            durationMinutes: { type: 'integer' },
            totalMarks: { type: 'integer' },
            generalInstructions: {
              type: 'array',
              items: { type: 'string' },
            },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  section: { type: 'string' },
                  type: {
                    type: 'string',
                    enum: ['MCQ', 'Assertion-Reasoning', 'Case-Study', 'Short Answer', 'Long Answer'],
                  },
                  marks: { type: 'integer' },
                  difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Hard'] },
                  topic: { type: 'string' },
                  casePassage: { type: 'string' },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  answer: { type: 'string' },
                  markingScheme: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: [
                  'id',
                  'section',
                  'type',
                  'marks',
                  'difficulty',
                  'topic',
                  'question',
                  'options',
                  'correctIndex',
                  'answer',
                  'markingScheme',
                ],
              },
            },
          },
          required: ['title', 'durationMinutes', 'totalMarks', 'generalInstructions', 'questions'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json({
      ...parsed,
      meta: {
        classLevel,
        board,
        subject,
        chapter: cleanChapter || 'Custom Notes',
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/generate-cheatsheet', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      classLevel = 'Class 10',
      subject = 'Science',
      chapter = '',
      sourceText = '',
      attachment,
    } = req.body ?? {};

    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanSource = String(sourceText || '').slice(0, 12000).trim();

    if (!cleanChapter && !cleanSource && !attachment?.data) {
      res.status(400).json({ error: 'Paste notes, enter a chapter name, or attach a file.' });
      return;
    }

    const prompt = [
      `Convert the following study material into a crisp 1-Page Quick Revision Cheat Sheet for a ${classLevel} ${subject} student.`,
      cleanChapter ? `Chapter / Topic: ${cleanChapter}` : '',
      cleanSource ? `Student Notes:\n"""\n${cleanSource}\n"""` : '',
      attachment?.data ? 'Extract and synthesize key concepts directly from the attached image/PDF page.' : '',
      'Include crisp exam-ready formulas/rules, key dates or laws/events, core definitions, memorable mnemonics/memory tricks, and common exam traps to avoid.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        systemInstruction: 'Return strictly valid JSON following the schema. Keep bullets concise and scannable for last-minute revision.',
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            formulas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  expression: { type: 'string' },
                  usage: { type: 'string' },
                },
                required: ['label', 'expression', 'usage'],
              },
            },
            keyDatesAndFacts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  key: { type: 'string' },
                  detail: { type: 'string' },
                },
                required: ['key', 'detail'],
              },
            },
            definitions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  meaning: { type: 'string' },
                },
                required: ['term', 'meaning'],
              },
            },
            memoryTricks: {
              type: 'array',
              items: { type: 'string' },
            },
            examTips: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['title', 'summary', 'formulas', 'keyDatesAndFacts', 'definitions', 'memoryTricks', 'examTips'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json({
      ...parsed,
      meta: {
        classLevel,
        subject,
        chapter: cleanChapter || 'Custom Notes',
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/generate-flashcards', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const { classLevel = 'Class 10', subject = 'Science', topic = '', sourceText = '' } = req.body ?? {};
    const cleanTopic = String(topic || '').slice(0, 200).trim();
    const cleanSource = String(sourceText || '').slice(0, 8000).trim();

    if (!cleanTopic && !cleanSource) {
      res.status(400).json({ error: 'Provide a topic or paste study notes.' });
      return;
    }

    const prompt = [
      `Create 8 crisp active-recall flashcards for ${classLevel} ${subject}.`,
      cleanTopic ? `Topic: ${cleanTopic}` : '',
      cleanSource ? `Notes:\n"""\n${cleanSource}\n"""` : '',
      'Each card must have a focused question/prompt on the front, a short accurate answer on the back, an optional quick memory hint, and subject/topic label.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            deckTitle: { type: 'string' },
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  front: { type: 'string' },
                  back: { type: 'string' },
                  hint: { type: 'string' },
                  topic: { type: 'string' },
                },
                required: ['id', 'front', 'back', 'topic'],
              },
            },
          },
          required: ['deckTitle', 'cards'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json(parsed);
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/weak-area-drill', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const { missedQuestions = [] } = req.body ?? {};
    const list = Array.isArray(missedQuestions) ? missedQuestions.slice(0, 10) : [];
    if (list.length === 0) {
      res.status(400).json({ error: 'No missed questions provided yet.' });
      return;
    }

    const summary = list
      .map(
        (m: { subject?: string; topic?: string; question?: string }, idx: number) =>
          `${idx + 1}. [${m.subject || 'General'} · ${m.topic || 'Concept'}] ${String(m.question || '').slice(0, 240)}`
      )
      .join('\n');

    const prompt = [
      'A student got the following exam questions wrong. Create a targeted 5-minute corrective drill with 4 fresh MCQs that test the exact underlying concepts they missed, plus a 1-sentence coaching tip for each.',
      `Missed questions:\n${summary}`,
    ].join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            drillTitle: { type: 'string' },
            focusSummary: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  topic: { type: 'string' },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  coachTip: { type: 'string' },
                },
                required: ['id', 'topic', 'question', 'options', 'correctIndex', 'explanation', 'coachTip'],
              },
            },
          },
          required: ['drillTitle', 'focusSummary', 'questions'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json(parsed);
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/grade-handwriting', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      question = '',
      marks = 3,
      markingScheme = [],
      officialAnswer = '',
      board = 'CBSE',
      subject = '',
      attachment,
    } = req.body ?? {};

    if (!attachment?.data || !attachment?.mimeType) {
      res.status(400).json({ error: 'Please upload a clear photo of your handwritten answer.' });
      return;
    }

    const cleanQuestion = String(question || '').slice(0, 1500).trim();
    const maxMarks = Math.max(1, Number(marks) || 3);
    const schemeLines = Array.isArray(markingScheme)
      ? markingScheme.map((s) => String(s)).join('\n- ')
      : String(markingScheme || '');
    const cleanAnswer = String(officialAnswer || '').slice(0, 2000).trim();

    if (!cleanQuestion) {
      res.status(400).json({ error: 'Missing question text for grading.' });
      return;
    }

    const prompt = [
      `You are a strict, fair ${board} Board Head Examiner grading a student's handwritten notebook answer photo${subject ? ` for ${subject}` : ''}.`,
      `Question (${maxMarks} marks):\n${cleanQuestion}`,
      cleanAnswer ? `Official Reference Answer:\n${cleanAnswer}` : '',
      schemeLines ? `Official Step-by-Step Marking Scheme:\n- ${schemeLines}` : '',
      'Carefully read the handwritten answer in the attached image (including equations, units, Hindi or English text, and diagrams if any).',
      `Award realistic board marks between 0 and ${maxMarks} (half-marks like 2.5 are encouraged where appropriate).`,
      'List exact MISSING board keywords or formulas/units that cost marks in missingKeywords (empty array only if full marks).',
      'Give a stepBreakdown matching the marking scheme points, brief strengths, a concise transcribedText summary of what the student wrote, and a crisp full-marks idealAnswer.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        systemInstruction:
          'Return strictly valid JSON matching the schema. Be encouraging yet exam-accurate like a real Indian board evaluator.',
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            marksAwarded: { type: 'number' },
            maxMarks: { type: 'number' },
            verdict: { type: 'string' },
            transcribedText: { type: 'string' },
            strengths: {
              type: 'array',
              items: { type: 'string' },
            },
            missingKeywords: {
              type: 'array',
              items: { type: 'string' },
            },
            stepBreakdown: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  step: { type: 'string' },
                  awarded: { type: 'string' },
                  comment: { type: 'string' },
                },
                required: ['step', 'awarded', 'comment'],
              },
            },
            idealAnswer: { type: 'string' },
          },
          required: [
            'marksAwarded',
            'maxMarks',
            'verdict',
            'transcribedText',
            'strengths',
            'missingKeywords',
            'stepBreakdown',
            'idealAnswer',
          ],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    const awarded = Math.min(maxMarks, Math.max(0, Number(parsed.marksAwarded) || 0));
    res.json({
      ...parsed,
      marksAwarded: Math.round(awarded * 2) / 2,
      maxMarks,
      missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords : [],
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      stepBreakdown: Array.isArray(parsed.stepBreakdown) ? parsed.stepBreakdown : [],
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
  console.log(`Student Partner server running on http://0.0.0:${PORT}`);
});
  
}

startServer();
