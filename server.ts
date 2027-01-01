import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_SYLLABUS_SESSION,
  getMasterSubjectEntry,
  makeSyllabusOverrideKey,
  mergeMasterWithCustom,
  normalizeBoardName,
  type CustomSyllabusOverride,
  type CustomSyllabusStore,
} from './src/data/masterSyllabus.ts';
import {
  getActiveAcademicSession,
  getDailyRotationContext,
} from './src/utils/academicEngine.ts';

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

// ============================================================================
// Live Custom Syllabus Store (data/customSyllabus.json) & Admin Auth Helpers
// ============================================================================

const DATA_DIR = path.resolve(__dirname, 'data');
const CUSTOM_SYLLABUS_PATH = path.resolve(DATA_DIR, 'customSyllabus.json');
const ADMIN_TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

function ensureSafeCustomFilePath(): string {
  const resolved = path.resolve(CUSTOM_SYLLABUS_PATH);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid syllabus storage path.');
  }
  return resolved;
}

function createEmptyCustomStore(): CustomSyllabusStore {
  return {
    version: 1,
    activeSession: DEFAULT_SYLLABUS_SESSION,
    updatedAt: new Date().toISOString(),
    overrides: {},
  };
}

function readCustomSyllabusStore(): CustomSyllabusStore {
  try {
    const filePath = ensureSafeCustomFilePath();
    if (!fs.existsSync(filePath)) {
      return createEmptyCustomStore();
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CustomSyllabusStore>;
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      activeSession:
        typeof parsed.activeSession === 'string' && parsed.activeSession.trim()
          ? parsed.activeSession.trim()
          : DEFAULT_SYLLABUS_SESSION,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      overrides:
        parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
    };
  } catch (err) {
    console.warn('[Syllabus] Could not read customSyllabus.json, using default:', err);
    return createEmptyCustomStore();
  }
}

function writeCustomSyllabusStore(store: CustomSyllabusStore): void {
  const filePath = ensureSafeCustomFilePath();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, filePath);
}

function getConfiguredAdminPasscode(): string {
  const configured = (process.env.ADMIN_PASSWORD || '').trim();
  return configured || '2027';
}

function constantTimeMatch(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf-8');
  const b = Buffer.from(expected, 'utf-8');
  const maxLen = Math.max(a.length, b.length, 1);
  const aPad = Buffer.alloc(maxLen);
  const bPad = Buffer.alloc(maxLen);
  a.copy(aPad);
  b.copy(bPad);
  return a.length === b.length && crypto.timingSafeEqual(aPad, bPad);
}

function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'syllabus_admin', exp: Date.now() + ADMIN_TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (!constantTimeMatch(sig, expectedSig)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return data.role === 'syllabus_admin' && typeof data.exp === 'number' && data.exp > Date.now();
  } catch {
    return false;
  }
}

function isAdminAuthorized(req: Request): boolean {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && verifyAdminToken(token)) return true;
  }
  const passcodeHeader = String(req.headers['x-admin-passcode'] || '').trim();
  if (passcodeHeader) {
    return constantTimeMatch(passcodeHeader, getConfiguredAdminPasscode());
  }
  return false;
}

function requireAdminAuth(req: Request, res: Response): boolean {
  if (!isAdminAuthorized(req)) {
    res.status(401).json({
      error: 'Admin passcode required. Please unlock the Syllabus Updater first.',
    });
    return false;
  }
  return true;
}

function resolveActiveSyllabusContext(
  board: string,
  classLevel: string,
  subject: string,
  chapter?: string
) {
  const customStore = readCustomSyllabusStore();
  const merged = mergeMasterWithCustom(customStore);
  const normBoard = normalizeBoardName(board);
  const entry = getMasterSubjectEntry(merged, normBoard, classLevel, subject);
  const autoSession = getActiveAcademicSession();
  const hasCustomOverride = Boolean(entry?.isCustom);
  const session = hasCustomOverride
    ? entry?.session || customStore.activeSession || autoSession
    : autoSession || entry?.session || DEFAULT_SYLLABUS_SESSION;
  const deletedTopics = entry?.deletedTopics || [];
  const chapters = entry?.chapters || [];
  const bookTitle = entry?.bookTitle || `${normBoard} Official Textbook`;

  return {
    board: normBoard,
    classLevel,
    subject,
    chapter: (chapter || '').trim(),
    session,
    bookTitle,
    chapters,
    deletedTopics,
    isCustom: Boolean(entry?.isCustom),
  };
}

function buildStrictSyllabusRules(
  ctx: ReturnType<typeof resolveActiveSyllabusContext>,
  extraAllowedChapters?: string[],
  extraDeletedTopics?: string[]
): string {
  const mergedDeleted = Array.from(
    new Set([
      ...ctx.deletedTopics,
      ...(Array.isArray(extraDeletedTopics)
        ? extraDeletedTopics.map((t) => String(t).trim()).filter(Boolean)
        : []),
    ])
  ).slice(0, 60);
  const deletedList =
    mergedDeleted.length > 0
      ? mergedDeleted.map((t) => `"${t}"`).join(', ')
      : 'None listed (still exclude all legacy/deprecated topics outside current textbook)';

  const allowedList =
    Array.isArray(extraAllowedChapters) && extraAllowedChapters.length > 0
      ? extraAllowedChapters
          .map((c) => String(c).trim())
          .filter(Boolean)
          .slice(0, 40)
      : ctx.chapters;

  const allowedBlock =
    allowedList.length > 0
      ? `- ALLOWED CHAPTERS (${ctx.session}): [${allowedList.map((c) => `"${c}"`).join(', ')}]. Never pick concepts from outside this list.`
      : '';

  return [
    `STRICT ${ctx.session} SYLLABUS LOCK (${ctx.board} · ${ctx.classLevel} · ${ctx.subject} · Book: ${ctx.bookTitle}):`,
    `- RULE A (100% NCERT / Textbook Boundary): Only test concepts, definitions, formulas, terms, and activities explicitly taught inside the selected ${ctx.session} chapter${ctx.chapter ? ` ("${ctx.chapter}")` : ''}. NEVER pull out-of-syllabus, legacy, or higher-grade concepts.`,
    allowedBlock,
    `- RULE B (Zero Deleted Topics): STRICTLY FORBID every single topic/chapter in this subject's deletedTopics list: [${deletedList}]. Do not mention, hint at, or generate any question, option, distractor, or note from those deleted topics.`,
    '- RULE C (Official Exam Blueprint — 50% Competency-Based): Follow the real board exam pattern strictly: 50% Competency-Based Questions (Case-Study/Source-Based passages, Assertion-Reasoning, NCERT Lab/Activity-based, and real-life application questions), 20% standard MCQs, and 30% Short & Long subjective questions with step-by-step board marking scheme answers.',
  ]
    .filter(Boolean)
    .join('\n');
}

function sanitizeSeenQuestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item || '').replace(/\s+/g, ' ').trim().slice(0, 180))
    .filter((item) => item.length >= 6)
    .slice(-100);
}

function buildAntiRepetitionBlock(seenQuestions: string[], randomSeed: string): string {
  const daily = getDailyRotationContext();
  const dailyLine = [
    `TODAY'S DAILY ROTATION ENGINE (${daily.dateKey} · Day ${daily.dayOfYear} · Session ${daily.session}):`,
    `- Daily Seed: ${daily.seed} · Request Seed: ${randomSeed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}.`,
    `- Today's Rotating Focus Lens (Day ${(daily.lensIndex % 4) + 1}/4): "${daily.lensTitle}".`,
    `- Lens Directive: ${daily.lensInstruction}`,
  ].join('\n');
  const rotationLine =
    'VARIETY ROTATION RULE: Actively rotate question angles across (1) numericals/calculations, (2) Assertion-Reasoning, (3) NCERT textbook activities/lab observations, and (4) real-life conceptual applications. Use fresh numbers, names, scenarios, and phrasing every single time.';
  if (seenQuestions.length === 0) {
    return `${dailyLine}\n${rotationLine}`;
  }
  const formatted = seenQuestions
    .slice(-60)
    .map((q, idx) => `${idx + 1}. "${q}"`)
    .join('\n');
  return [
    dailyLine,
    rotationLine,
    `STRICT ZERO-REPETITION RULE: The student has ALREADY seen ${seenQuestions.length} question(s) in this chapter. NEVER repeat, rephrase, or recycle the same core stem/scenario/numbers as ANY of these:`,
    formatted,
  ].join('\n');
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', aiReady: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') });
});

app.get('/api/syllabus/custom', (_req: Request, res: Response) => {
  const store = readCustomSyllabusStore();
  res.json(store);
});

app.post('/api/syllabus/verify', (req: Request, res: Response) => {
  const passcode = String(req.body?.passcode || '').trim();
  if (!passcode || !constantTimeMatch(passcode, getConfiguredAdminPasscode())) {
    res.status(401).json({ error: 'Incorrect admin passcode. Please try again.' });
    return;
  }
  const token = issueAdminToken();
  res.json({
    ok: true,
    token,
    expiresInMs: ADMIN_TOKEN_TTL_MS,
    usingEnvPassword: Boolean((process.env.ADMIN_PASSWORD || '').trim()),
  });
});

app.post('/api/syllabus/auto-convert', async (req: Request, res: Response) => {
  if (!requireAdminAuth(req, res)) return;

  try {
    const {
      board = 'CBSE',
      classLevel = 'Class 10',
      subject = 'Science',
      session = '2027-28',
      rawText = '',
      attachment,
    } = req.body ?? {};

    const cleanBoard = normalizeBoardName(String(board));
    const cleanClass = String(classLevel || 'Class 10').trim().slice(0, 30);
    const cleanSubject = String(subject || 'Science').trim().slice(0, 80);
    const cleanSession = String(session || '2027-28').trim().slice(0, 20) || '2027-28';
    const cleanText = String(rawText || '').trim().slice(0, 30000);

    if (!cleanText && !attachment?.data) {
      res.status(400).json({
        error: 'Paste the syllabus PDF text or chapter list (or attach a PDF/image).',
      });
      return;
    }

    let parsedEntry: {
      bookTitle?: string;
      totalMarks?: number;
      internalMarks?: number;
      durationMinutes?: number;
      patternSummary?: string;
      chapters: string[];
      deletedTopics: string[];
    };

    const geminiReady = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );

    if (geminiReady) {
      const prompt = [
        `You are an official Indian school board curriculum parser for ${cleanBoard} ${cleanClass} ${cleanSubject} (Session ${cleanSession}).`,
        'Extract EVERY official chapter name cleanly (do NOT omit, merge, or truncate any chapter; preserve exact chapter numbers/titles if given).',
        'Extract EVERY deleted, rationalized, removed, or omitted topic into deletedTopics (empty array if none mentioned).',
        'Also extract bookTitle, totalMarks, internalMarks, durationMinutes, and a concise 1-line patternSummary if present in the source text.',
        cleanText ? `Pasted Syllabus Text:\n"""\n${cleanText}\n"""` : '',
        attachment?.data ? 'Also read and extract the full chapter list from the attached syllabus PDF/image.' : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithFallback({
        contents: buildMultimodalContents(prompt, attachment),
        config: {
          systemInstruction:
            'Return strictly valid JSON matching the schema. Do not invent fake chapters or truncate lists. Preserve Hindi/Sanskrit Unicode titles verbatim if present.',
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'object',
            properties: {
              bookTitle: { type: 'string' },
              totalMarks: { type: 'integer' },
              internalMarks: { type: 'integer' },
              durationMinutes: { type: 'integer' },
              patternSummary: { type: 'string' },
              chapters: { type: 'array', items: { type: 'string' } },
              deletedTopics: { type: 'array', items: { type: 'string' } },
            },
            required: ['chapters', 'deletedTopics'],
          },
        },
      });

      const aiParsed = JSON.parse(sanitizeJsonText(response.text)) as Partial<typeof parsedEntry>;
      parsedEntry = {
        bookTitle: typeof aiParsed.bookTitle === 'string' ? aiParsed.bookTitle.slice(0, 140) : undefined,
        totalMarks: typeof aiParsed.totalMarks === 'number' && aiParsed.totalMarks > 0 ? aiParsed.totalMarks : undefined,
        internalMarks: typeof aiParsed.internalMarks === 'number' && aiParsed.internalMarks >= 0 ? aiParsed.internalMarks : undefined,
        durationMinutes: typeof aiParsed.durationMinutes === 'number' && aiParsed.durationMinutes > 0 ? aiParsed.durationMinutes : undefined,
        patternSummary: typeof aiParsed.patternSummary === 'string' ? aiParsed.patternSummary.slice(0, 260) : undefined,
        chapters: Array.isArray(aiParsed.chapters)
          ? aiParsed.chapters.map((c) => String(c).trim()).filter(Boolean).slice(0, 80)
          : [],
        deletedTopics: Array.isArray(aiParsed.deletedTopics)
          ? aiParsed.deletedTopics.map((d) => String(d).trim()).filter(Boolean).slice(0, 80)
          : [],
      };
    } else {
      // Clean line-based deterministic fallback parser if GEMINI_API_KEY is not configured
      const lines = cleanText
        .split(/\r?\n/)
        .map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim())
        .filter((l) => l.length >= 2);
      const deletedIdx = lines.findIndex((l) => /deleted|removed|omitted|rationalized/i.test(l));
      const chapters = (deletedIdx >= 0 ? lines.slice(0, deletedIdx) : lines).slice(0, 80);
      const deletedTopics = (deletedIdx >= 0 ? lines.slice(deletedIdx + 1) : []).slice(0, 80);
      parsedEntry = { chapters, deletedTopics };
    }

    if (parsedEntry.chapters.length === 0) {
      res.status(400).json({
        error: 'No chapters could be detected. Paste a clearer chapter list and try again.',
      });
      return;
    }

    const key = makeSyllabusOverrideKey(cleanBoard, cleanClass, cleanSubject);
    const store = readCustomSyllabusStore();
    const override: CustomSyllabusOverride = {
      key,
      board: cleanBoard,
      classLevel: cleanClass,
      subject: cleanSubject,
      session: cleanSession,
      bookTitle: parsedEntry.bookTitle,
      totalMarks: parsedEntry.totalMarks,
      internalMarks: parsedEntry.internalMarks,
      durationMinutes: parsedEntry.durationMinutes,
      patternSummary: parsedEntry.patternSummary,
      chapters: parsedEntry.chapters,
      deletedTopics: parsedEntry.deletedTopics,
      updatedAt: new Date().toISOString(),
      sourceNotes: cleanText.slice(0, 300),
    };

    const nextStore: CustomSyllabusStore = {
      version: store.version + 1,
      activeSession: cleanSession,
      updatedAt: override.updatedAt,
      overrides: {
        ...store.overrides,
        [key]: override,
      },
    };

    writeCustomSyllabusStore(nextStore);
    res.json({ ok: true, override, store: nextStore });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.delete('/api/syllabus/custom', (req: Request, res: Response) => {
  if (!requireAdminAuth(req, res)) return;
  try {
    const key = String(req.body?.key || req.query?.key || '').trim();
    if (!key) {
      res.status(400).json({ error: 'Missing override key to revert.' });
      return;
    }
    const store = readCustomSyllabusStore();
    if (store.overrides[key]) {
      delete store.overrides[key];
    }
    const remainingSessions = Object.values(store.overrides).map((o) => o.session).filter(Boolean);
    const nextStore: CustomSyllabusStore = {
      version: store.version + 1,
      activeSession: remainingSessions[0] || DEFAULT_SYLLABUS_SESSION,
      updatedAt: new Date().toISOString(),
      overrides: store.overrides,
    };
    writeCustomSyllabusStore(nextStore);
    res.json({ ok: true, store: nextStore });
  } catch (err) {
    console.error('[Syllabus] Delete error:', err);
    res.status(500).json({ error: 'Could not revert syllabus override.' });
  }
});

const EXAM_QUESTION_ITEM_SCHEMA = {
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
};

interface RawGeneratedQuestion {
  id?: string;
  section?: string;
  type?: 'MCQ' | 'Assertion-Reasoning' | 'Case-Study' | 'Short Answer' | 'Long Answer';
  marks?: number;
  difficulty?: 'Easy' | 'Moderate' | 'Hard';
  topic?: string;
  casePassage?: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  answer?: string;
  markingScheme?: string[];
}

function normalizeGeneratedQuestion(
  q: RawGeneratedQuestion,
  idx: number,
  prefix: string,
  fallbackSection: string,
  fallbackType: RawGeneratedQuestion['type'],
  fallbackMarks: number,
  fallbackTopic: string
) {
  const type = q.type || fallbackType || 'MCQ';
  const isObj = type === 'MCQ' || type === 'Assertion-Reasoning';
  const rawOptions = Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [];
  const options = isObj ? rawOptions : rawOptions.length >= 2 ? rawOptions : [];
  const correctIndex =
    options.length > 0 ? Math.max(0, Math.min(options.length - 1, Number(q.correctIndex) || 0)) : -1;
  return {
    id: q.id || `${prefix}-q${idx + 1}`,
    section: String(q.section || fallbackSection),
    type,
    marks: Math.max(1, Number(q.marks) || fallbackMarks),
    difficulty: q.difficulty || 'Moderate',
    topic: String(q.topic || fallbackTopic),
    casePassage: q.casePassage ? String(q.casePassage) : undefined,
    question: String(q.question || '').trim(),
    options,
    correctIndex,
    answer: String(q.answer || (options.length > 0 && correctIndex >= 0 ? options[correctIndex] : '')).trim(),
    markingScheme: Array.isArray(q.markingScheme)
      ? q.markingScheme.map(String).filter(Boolean)
      : [],
  };
}

async function generateQuestionBatch(opts: {
  sylCtx: ReturnType<typeof resolveActiveSyllabusContext>;
  strictRules: string;
  antiRepeatBlock: string;
  batchPrompt: string;
  sourceText?: string;
  attachment?: { data: string; mimeType: string; name?: string };
  maxOutputTokens?: number;
}): Promise<RawGeneratedQuestion[]> {
  const prompt = [
    `You are a senior ${opts.sylCtx.board} & Indian school board paper setter for Session ${opts.sylCtx.session}.`,
    `Context: ${opts.sylCtx.classLevel} · ${opts.sylCtx.board} · ${opts.sylCtx.subject}${
      opts.sylCtx.chapter ? ` · Topic/Chapter: ${opts.sylCtx.chapter}` : ''
    }.`,
    opts.strictRules,
    opts.antiRepeatBlock,
    opts.batchPrompt,
    opts.sourceText ? `Reference chapter text / student notes:\n"""\n${opts.sourceText}\n"""` : '',
    opts.attachment?.data
      ? 'Also analyze the attached note image or PDF document carefully and base questions strictly on its concepts.'
      : '',
    'Every question MUST include: accurate board-level wording, explicit marks, difficulty (Easy, Moderate, or Hard), clear topic tag strictly inside the allowed chapter(s), and a concise step-by-step marking-scheme answer.',
    'For MCQs and Assertion-Reasoning questions, provide EXACTLY 4 options and set correctIndex (0-3).',
    'For Case-Study questions, include a realistic 3-4 sentence passage in casePassage and concise sub-questions inside question (leave options as [] and correctIndex as -1 unless single-MCQ).',
    'For Short Answer and Long Answer subjective questions, leave options as [] and correctIndex as -1.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await generateWithFallback({
    contents: buildMultimodalContents(prompt, opts.attachment),
    config: {
      temperature: 0.95,
      maxOutputTokens: opts.maxOutputTokens || 12288,
      systemInstruction: `You are strictly locked to the ${opts.sylCtx.session} ${opts.sylCtx.board} official syllabus. NEVER ask out-of-syllabus, higher-grade, or deleted/rationalized topics. Return strictly valid JSON matching the requested schema. Use clear textbook notation (Unicode symbols like ², ³, →, Δ, π, √, θ where helpful).`,
      responseMimeType: 'application/json',
      responseJsonSchema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: EXAM_QUESTION_ITEM_SCHEMA,
          },
        },
        required: ['questions'],
      },
    },
  });

  const parsed = JSON.parse(sanitizeJsonText(response.text)) as {
    questions?: RawGeneratedQuestion[];
  };
  return Array.isArray(parsed.questions) ? parsed.questions.filter((q) => Boolean(q?.question)) : [];
}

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
      seenQuestions = [],
      randomSeed = '',
      allowedChapters = [],
      deletedTopics = [],
    } = req.body ?? {};

    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanSource = String(sourceText || '').slice(0, 12000).trim();
    const cleanSeen = sanitizeSeenQuestions(seenQuestions);
    const cleanSeed = String(randomSeed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);
    const isDemo = mode === 'demo';
    const isMock80 = mode === 'mock_80';
    const isMock = mode === 'mock_40' || isMock80;
    const isTopicDrill = mode === 'topic_drill';
    const isTop30 = mode === 'top30';

    if (!cleanChapter && !cleanSource && !attachment?.data) {
      res.status(400).json({ error: 'Provide a topic/chapter, paste notes, or attach an image/PDF.' });
      return;
    }

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanChapter
    );
    const strictRules = buildStrictSyllabusRules(
      sylCtx,
      Array.isArray(allowedChapters) ? allowedChapters : undefined,
      Array.isArray(deletedTopics) ? deletedTopics : undefined
    );
    const antiRepeatBlock = buildAntiRepetitionBlock(cleanSeen, cleanSeed);

    // Multi-step reliable generation for full-length 80-mark / 39-question board paper
    if (isMock80) {
      const part1Prompt = `Generate PART 1 ONLY (Section A — 20 questions, 1 mark each = 20 marks):
- EXACTLY 16 MCQs (type: "MCQ", section: "Section A", marks: 1, 4 options, correctIndex 0-3). Mix conceptual, numerical, lab-activity, and real-life competency MCQs.
- EXACTLY 4 Assertion-Reasoning Questions (type: "Assertion-Reasoning", section: "Section A", marks: 1). Every A-R question must clearly state "Assertion (A): ...\\nReason (R): ..." and use the 4 standard A/B/C/D options.
Keep markingScheme to 1–2 concise bullets explaining why the right option is correct.`;

      const part2Prompt = `Generate PART 2 ONLY (Section B + Section C — 13 questions, 33 marks):
- EXACTLY 6 Very Short Answer Questions (type: "Short Answer", section: "Section B", marks: 2, options: [], correctIndex: -1). Crisp 2-mark board questions.
- EXACTLY 7 Short Answer Questions (type: "Short Answer", section: "Section C", marks: 3, options: [], correctIndex: -1). Include numericals, differences, reasoning, and NCERT activity questions.
Give 2–3 exact step-by-step marking points per question (e.g., "[1 mark] Formula/concept").`;

      const part3Prompt = `Generate PART 3 ONLY (Section D + Section E — 6 questions, 27 marks):
- EXACTLY 3 Long Answer Questions (type: "Long Answer", section: "Section D", marks: 5, options: [], correctIndex: -1). Rigorous 5-mark board questions with sub-parts (a), (b), (c) where suitable.
- EXACTLY 3 Case-Study / Source-Based Competency Questions (type: "Case-Study", section: "Section E", marks: 4, options: [], correctIndex: -1). Each MUST have a rich 3–4 sentence realistic casePassage and sub-questions (i), (ii), (iii) totaling 4 marks.
Give clear step-by-step marking points totaling the exact marks.`;

      const [rawPart1, rawPart2, rawPart3] = await Promise.all([
        generateQuestionBatch({
          sylCtx,
          strictRules,
          antiRepeatBlock,
          batchPrompt: part1Prompt,
          sourceText: cleanSource,
          attachment,
          maxOutputTokens: 12288,
        }),
        generateQuestionBatch({
          sylCtx,
          strictRules,
          antiRepeatBlock,
          batchPrompt: part2Prompt,
          sourceText: cleanSource,
          attachment,
          maxOutputTokens: 12288,
        }),
        generateQuestionBatch({
          sylCtx,
          strictRules,
          antiRepeatBlock,
          batchPrompt: part3Prompt,
          sourceText: cleanSource,
          attachment,
          maxOutputTokens: 12288,
        }),
      ]);

      const mergedQuestions = [
        ...rawPart1.map((q, i) =>
          normalizeGeneratedQuestion(
            q,
            i,
            `m80-a-${cleanSeed}`,
            'Section A',
            i < 16 ? 'MCQ' : 'Assertion-Reasoning',
            1,
            cleanChapter || sylCtx.subject
          )
        ),
        ...rawPart2.map((q, i) =>
          normalizeGeneratedQuestion(
            q,
            rawPart1.length + i,
            `m80-bc-${cleanSeed}`,
            i < 6 ? 'Section B' : 'Section C',
            'Short Answer',
            i < 6 ? 2 : 3,
            cleanChapter || sylCtx.subject
          )
        ),
        ...rawPart3.map((q, i) =>
          normalizeGeneratedQuestion(
            q,
            rawPart1.length + rawPart2.length + i,
            `m80-de-${cleanSeed}`,
            i < 3 ? 'Section D' : 'Section E',
            i < 3 ? 'Long Answer' : 'Case-Study',
            i < 3 ? 5 : 4,
            cleanChapter || sylCtx.subject
          )
        ),
      ].map((q, idx) => ({ ...q, id: `mock80-${cleanSeed}-q${idx + 1}` }));

      const computedMarks = mergedQuestions.reduce((acc, q) => acc + q.marks, 0) || 80;
      console.log(`[Mock 80] Generated ${mergedQuestions.length} questions / ${computedMarks} marks`);

      res.json({
        title: `${sylCtx.board} ${sylCtx.classLevel} ${sylCtx.subject} — Full-Length 80-Mark Mock Paper (${sylCtx.session})`,
        durationMinutes: 180,
        totalMarks: computedMarks,
        generalInstructions: [
          `This question paper contains ${mergedQuestions.length} questions divided into five sections: A, B, C, D, and E.`,
          'Section A (Q1–Q20): 16 MCQs and 4 Assertion-Reasoning questions of 1 mark each (20 marks).',
          'Section B (Q21–Q26): 6 Very Short Answer questions of 2 marks each (12 marks).',
          'Section C (Q27–Q33): 7 Short Answer questions of 3 marks each (21 marks).',
          'Section D (Q34–Q36): 3 Long Answer questions of 5 marks each (15 marks).',
          'Section E (Q37–Q39): 3 Case-Study / Source-Based Competency questions of 4 marks each (12 marks).',
        ],
        questions: mergedQuestions,
        meta: {
          classLevel: sylCtx.classLevel,
          board: sylCtx.board,
          subject: sylCtx.subject,
          chapter: cleanChapter || 'Full Syllabus',
          session: sylCtx.session,
          generatedAt: new Date().toISOString(),
        },
      });
      return;
    }

    const paperTargetMarks =
      mode === 'mock_40' ? 40 : isTop30 ? 60 : Number(totalMarks) || 20;
    const blueprintInstructions = isDemo
      ? 'Generate EXACTLY 3 authentic exam questions following the official competency mix: 1 Case-Study/Competency Assertion-Reasoning (1 mark), 1 Standard MCQ (1 mark), and 1 Short Answer (2 marks) with step-by-step marking-scheme answers.'
      : isTop30
      ? `Generate EXACTLY 30 highest-probability, exam-predicted "Top 30 Most Likely ${sylCtx.session} Exam Questions" strictly from "${cleanChapter || sylCtx.subject}" (highest weightage NCERT Exemplar, board PYQ-style competency, Assertion-Reasoning, Case-Study, and numerical/subjective questions). Exact distribution:
- Section A (Q1–Q10, 1 mark each): 10 High-Probability Competency & NCERT Exemplar MCQs.
- Section B (Q11–Q16, 1 mark each): 6 Tricky Assertion-Reasoning MCQs (with standard A/B/C/D Assertion-Reason options).
- Section C (Q17–Q20, 4 marks each): 4 Case-Study / Source-Based / Lab-Activity questions with concise 2-sentence casePassage.
- Section D (Q21–Q26, 2–3 marks each): 6 High-Weightage Short Answer subjective questions (options: [], correctIndex: -1).
- Section E (Q27–Q30, 5 marks each): 4 Most-Repeated Long Answer subjective questions (options: [], correctIndex: -1).
Keep every question crisp and every markingScheme entry concise (2–4 short point-wise bullets with exact marks like "[1 mark] ..." so all 30 questions fit cleanly with exact step-by-step marking schemes). Title the paper "Top 30 Most Likely ${sylCtx.session} Exam Questions — ${cleanChapter || sylCtx.subject}".`
      : isMock
      ? `Generate a realistic, structured ${sylCtx.board} ${sylCtx.classLevel} ${sylCtx.subject} (${sylCtx.session}) mock question paper targeting ${paperTargetMarks} marks across Sections A, B, C, D, and E. STRICT WEIGHTAGE: 50% Competency-Based Questions (Case-Study/Source-Based passages, Assertion-Reasoning, NCERT Lab/Activity-based, real-life application), 20% standard MCQs, and 30% Short & Long subjective questions (2, 3, and 5 marks) with step-by-step board marking scheme answers. Include at least ${mode === 'mock_80' ? '16' : '12'} varied, rigorous original questions.`
      : isTopicDrill
      ? `Generate a 10-question focused board-pattern Topic Drill strictly from "${cleanChapter || sylCtx.subject}" (difficulty: ${difficulty}): 3 Assertion-Reasoning/Activity-Based Competency MCQs (1 mark each), 2 Case-Study/Source-Based MCQs (1 mark each), 2 Standard Concept MCQs (1 mark each), 2 Short Answer subjective questions (2-3 marks each), and 1 Long Answer question (5 marks). That enforces 50% Competency-Based, 20% Standard MCQs, and 30% Subjective!`
      : `Generate 10 authentic ${sylCtx.board} (${sylCtx.session}) exam questions enforcing the 50-20-30 official blueprint: 3 Competency-Based objective questions (Assertion-Reasoning & NCERT Lab/Activity-based, 1 mark each), 2 Standard MCQs (1 mark each), 2 Case-Study/Source-Based passages (4 marks each), 2 Short Answers (3 marks each), and 1 Long Answer (5 marks). Target difficulty: ${difficulty}.`;

    const prompt = [
      `You are a senior ${sylCtx.board} & Indian school board paper setter for Session ${sylCtx.session}.`,
      `Context: ${sylCtx.classLevel} · ${sylCtx.board} · ${sylCtx.subject}${cleanChapter ? ` · Topic/Chapter: ${cleanChapter}` : ''}.`,
      strictRules,
      antiRepeatBlock,
      blueprintInstructions,
      cleanSource ? `Reference chapter text / student notes:\n"""\n${cleanSource}\n"""` : '',
      attachment?.data ? 'Also analyze the attached note image or PDF document carefully and base questions strictly on its concepts.' : '',
      'Every question MUST include: accurate board-level wording, explicit marks, difficulty (Easy, Moderate, or Hard), clear topic tag strictly inside the selected chapter, and a concise step-by-step marking-scheme answer.',
      'For MCQs and Assertion-Reasoning questions, provide exactly 4 options and set correctIndex (0-3).',
      'For Case-Study questions, include a realistic 3-4 sentence passage in casePassage.',
      'For non-MCQ questions, leave options as an empty array and correctIndex as -1.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        temperature: 0.95,
        ...(isTop30 ? { maxOutputTokens: 16384 } : {}),
        systemInstruction:
          `You are strictly locked to the ${sylCtx.session} ${sylCtx.board} official syllabus. NEVER ask out-of-syllabus, higher-grade, or deleted/rationalized topics. Always obey the 50% Competency-Based / 20% Standard MCQ / 30% Subjective blueprint. Return strictly valid JSON matching the requested schema. Use clear textbook notation (Unicode symbols like ², ³, →, Δ, π, √, θ where helpful).`,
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
        classLevel: sylCtx.classLevel,
        board: sylCtx.board,
        subject: sylCtx.subject,
        chapter: cleanChapter || 'Custom Notes',
        session: sylCtx.session,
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
      board = 'CBSE',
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

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanChapter
    );
    const strictRules = buildStrictSyllabusRules(sylCtx);

    const prompt = [
      `Convert the following study material into a crisp 1-Page Quick Revision Cheat Sheet for a ${sylCtx.classLevel} ${sylCtx.board} ${sylCtx.subject} (${sylCtx.session}) student.`,
      strictRules,
      cleanChapter ? `Chapter / Topic: ${cleanChapter}` : '',
      cleanSource ? `Student Notes:\n"""\n${cleanSource}\n"""` : '',
      attachment?.data ? 'Extract and synthesize key concepts directly from the attached image/PDF page.' : '',
      'Include crisp exam-ready formulas/rules, key dates or laws/events, core definitions, memorable mnemonics/memory tricks, and common exam traps to avoid — strictly excluding all deleted topics listed above.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        systemInstruction: `Stay 100% inside the ${sylCtx.session} ${sylCtx.board} textbook boundary and exclude all deletedTopics. Return strictly valid JSON following the schema.`,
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
    const {
      classLevel = 'Class 10',
      board = 'CBSE',
      subject = 'Science',
      topic = '',
      sourceText = '',
    } = req.body ?? {};
    const cleanTopic = String(topic || '').slice(0, 200).trim();
    const cleanSource = String(sourceText || '').slice(0, 8000).trim();

    if (!cleanTopic && !cleanSource) {
      res.status(400).json({ error: 'Provide a topic or paste study notes.' });
      return;
    }

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanTopic
    );
    const strictRules = buildStrictSyllabusRules(sylCtx);

    const prompt = [
      `Create 8 crisp active-recall flashcards for ${sylCtx.classLevel} ${sylCtx.board} ${sylCtx.subject} (${sylCtx.session}).`,
      strictRules,
      cleanTopic ? `Topic: ${cleanTopic}` : '',
      cleanSource ? `Notes:\n"""\n${cleanSource}\n"""` : '',
      'Each card must have a focused question/prompt on the front, a short accurate answer on the back, an optional quick memory hint, and subject/topic label. Include application/activity recall cards.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        systemInstruction: `Stay strictly within the ${sylCtx.session} ${sylCtx.board} syllabus and never include any deletedTopics. Return strictly valid JSON.`,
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
    const { missedQuestions = [], board = 'CBSE', classLevel = 'Class 10' } = req.body ?? {};
    const list = Array.isArray(missedQuestions) ? missedQuestions.slice(0, 10) : [];
    if (list.length === 0) {
      res.status(400).json({ error: 'No missed questions provided yet.' });
      return;
    }

    const firstSubject = String(list[0]?.subject || 'Science');
    const sylCtx = resolveActiveSyllabusContext(String(board), String(classLevel), firstSubject);
    const strictRules = buildStrictSyllabusRules(sylCtx);

    const summary = list
      .map(
        (m: { subject?: string; topic?: string; question?: string }, idx: number) =>
          `${idx + 1}. [${m.subject || 'General'} · ${m.topic || 'Concept'}] ${String(m.question || '').slice(0, 240)}`
      )
      .join('\n');

    const prompt = [
      `A ${sylCtx.board} ${sylCtx.classLevel} student got the following exam questions wrong. Create a targeted 5-minute corrective drill with 4 fresh competency-focused MCQs (include Assertion-Reasoning / application) that test the exact underlying concepts they missed, plus a 1-sentence coaching tip for each.`,
      strictRules,
      `Missed questions:\n${summary}`,
    ].join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        systemInstruction: `Stay strictly inside the ${sylCtx.session} ${sylCtx.board} syllabus and never ask from deletedTopics. Return strictly valid JSON.`,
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
      `You are a STRICT, fair ${board} Board Head Examiner grading a student's handwritten notebook answer photo${subject ? ` for ${subject}` : ''} using the official Board Examiner Marking Scheme.`,
      `Question (${maxMarks} marks):\n${cleanQuestion}`,
      cleanAnswer ? `Official Reference Answer:\n${cleanAnswer}` : '',
      schemeLines ? `Official Step-by-Step Marking Scheme:\n- ${schemeLines}` : '',
      'Carefully read the handwritten answer in the attached image (including equations, SI units, balanced chemical equations, Hindi or English text, underlining, and diagrams if any).',
      `Award realistic, strict board marks between 0 and ${maxMarks} (half-marks like 2.5 are strongly encouraged where partial value points are earned).`,
      '1. stepBreakdown: Break down the official marking scheme step by step (one row per value point). Format "awarded" clearly like "0.5 / 1", "1 / 1", or "0 / 1" and explain strictly why marks were awarded or deducted.',
      '2. missingKeywords: List the EXACT missing NCERT / Board keywords, formulas, law names, balanced equations, or SI units that cost marks (empty array ONLY if full marks).',
      '3. presentationTips: Give 2–4 actionable board-examiner presentation & diagram tips (e.g., boxing final answer with SI unit, underlining keywords, drawing a neat labelled diagram/ray diagram/circuit, bullet points instead of paragraph) to convert this answer into full marks.',
      '4. strengths: Brief points the student wrote accurately.',
      '5. transcribedText: Concise faithful transcription of what was read from the photo.',
      '6. idealAnswer: A crisp, full-marks Topper Model Answer structured exactly the way a board topper writes it (numbered points, bolded keywords/formulas, SI units, and diagram note if relevant).',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: buildMultimodalContents(prompt, attachment),
      config: {
        systemInstruction:
          'Return strictly valid JSON matching the schema. Grade strictly like an experienced Indian CBSE/ICSE/State Board Head Examiner following NCERT step-marking rules.',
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
            presentationTips: {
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
            'presentationTips',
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
      presentationTips: Array.isArray(parsed.presentationTips) ? parsed.presentationTips : [],
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      stepBreakdown: Array.isArray(parsed.stepBreakdown) ? parsed.stepBreakdown : [],
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/rapid-fire', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      board = 'CBSE',
      classLevel = 'Class 10',
      subject = 'Science',
      chapter = '',
      allowedChapters = [],
      deletedTopics = [],
      seenQuestions = [],
      randomSeed = '',
    } = req.body ?? {};

    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanSeen = sanitizeSeenQuestions(seenQuestions);
    const cleanSeed = String(randomSeed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanChapter
    );
    const strictRules = buildStrictSyllabusRules(
      sylCtx,
      Array.isArray(allowedChapters) ? allowedChapters : undefined,
      Array.isArray(deletedTopics) ? deletedTopics : undefined
    );
    const antiRepeatBlock = buildAntiRepetitionBlock(cleanSeen, cleanSeed);

    const prompt = [
      `You are building a fast 60-Second Rapid Fire MCQ quiz for ${sylCtx.board} ${sylCtx.classLevel} ${sylCtx.subject} (${sylCtx.session}).`,
      cleanChapter ? `Focus strictly on chapter: "${cleanChapter}".` : 'Cover only allowed chapters from this syllabus.',
      strictRules,
      antiRepeatBlock,
      'Generate EXACTLY 12 snappy, crystal-clear, 1-mark MCQs playable in under 5–8 seconds each. Rotate across: quick numericals, Assertion-Reasoning, NCERT lab/activity facts, and conceptual applications. Each question MUST have 4 concise options, correctIndex (0–3), a crisp 1-sentence explanation, and topic strictly inside the chapter.',
    ].join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        temperature: 0.95,
        systemInstruction: `Strictly enforce the ${sylCtx.session} ${sylCtx.board} syllabus lock. NEVER ask any question from deletedTopics or outside allowedChapters. Never repeat any question in seenQuestions. Return strictly valid JSON.`,
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  topic: { type: 'string' },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['id', 'topic', 'question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text)) as {
      questions?: Array<{
        id?: string;
        topic?: string;
        question?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
      }>;
    };
    const questions = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .filter((q) => q.question && Array.isArray(q.options) && q.options.length >= 2)
      .map((q, idx) => ({
        id: q.id || `rf-${cleanSeed}-${idx + 1}`,
        subject: sylCtx.subject,
        classLevel: sylCtx.classLevel,
        topic: String(q.topic || cleanChapter || sylCtx.subject),
        question: String(q.question),
        options: (q.options || []).slice(0, 4).map(String),
        correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
        explanation: String(q.explanation || ''),
      }));

    res.json({ questions, session: sylCtx.session });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/adaptive-question', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      board = 'CBSE',
      classLevel = 'Class 10',
      subject = 'Science',
      chapter = '',
      allowedChapters = [],
      deletedTopics = [],
      difficulty = 'Standard',
      focusConcept = '',
      seenQuestions = [],
      randomSeed = '',
    } = req.body ?? {};

    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanFocus = String(focusConcept || '').slice(0, 200).trim();
    const cleanSeen = sanitizeSeenQuestions(seenQuestions);
    const cleanSeed = String(randomSeed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);
    const allowedDiff = ['Foundation', 'Standard', 'Competency / HOTS'].includes(String(difficulty))
      ? String(difficulty)
      : 'Standard';

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanChapter
    );
    const strictRules = buildStrictSyllabusRules(
      sylCtx,
      Array.isArray(allowedChapters) ? allowedChapters : undefined,
      Array.isArray(deletedTopics) ? deletedTopics : undefined
    );
    const antiRepeatBlock = buildAntiRepetitionBlock(cleanSeen, cleanSeed);

    const diffGuidance =
      allowedDiff === 'Competency / HOTS'
        ? 'Make this a genuine CBSE Competency / HOTS question (multi-step reasoning, tricky Assertion-Reasoning, real-life application, NCERT activity inference, or application numerical).'
        : allowedDiff === 'Foundation'
        ? 'Make this a clear, confidence-building NCERT concept-check question covering the core definition, rule, or single-step formula.'
        : 'Make this a board-exam Standard level MCQ testing conceptual clarity and direct NCERT textbook application.';

    const prompt = [
      `You are an adaptive ${sylCtx.board} Exam Trainer for ${sylCtx.classLevel} ${sylCtx.subject} (${sylCtx.session}).`,
      cleanChapter ? `Target chapter: "${cleanChapter}".` : '',
      cleanFocus
        ? `REMEDIATION MODE: The student JUST got a question wrong on "${cleanFocus}". Generate a SIMILAR but fresh practice MCQ targeting that exact weak concept so they can master it!`
        : '',
      `Difficulty Level: ${allowedDiff}. ${diffGuidance}`,
      strictRules,
      antiRepeatBlock,
      'Return EXACTLY 1 high-quality MCQ with:',
      '- question (crisp, board-accurate wording)',
      '- options (exactly 4 unambiguous choices)',
      '- correctIndex (0–3)',
      '- topic (exact sub-concept inside the chapter)',
      '- questionFormat (one of: "Numerical", "Assertion-Reasoning", "NCERT Activity", "Conceptual Application", "Case-Based")',
      '- ncertHint (1–2 sentence NCERT concept hint that guides the student if they answer wrong)',
      '- keyRuleOrFormula (the EXACT formula, law, equation, or golden NCERT rule to remember)',
      '- explanation (concise step-by-step reasoning showing why the correct option is right)',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        temperature: 0.95,
        systemInstruction: `Stay strictly locked to the ${sylCtx.session} ${sylCtx.board} syllabus, forbid all deletedTopics, never repeat any seenQuestions, and return strictly valid JSON.`,
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            topic: { type: 'string' },
            difficulty: {
              type: 'string',
              enum: ['Foundation', 'Standard', 'Competency / HOTS'],
            },
            questionFormat: { type: 'string' },
            question: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            correctIndex: { type: 'integer' },
            ncertHint: { type: 'string' },
            keyRuleOrFormula: { type: 'string' },
            explanation: { type: 'string' },
          },
          required: [
            'id',
            'topic',
            'difficulty',
            'questionFormat',
            'question',
            'options',
            'correctIndex',
            'ncertHint',
            'keyRuleOrFormula',
            'explanation',
          ],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json({
      ...parsed,
      id: parsed.id || `adp-${cleanSeed}`,
      difficulty: allowedDiff,
      options: Array.isArray(parsed.options) ? parsed.options.slice(0, 4).map(String) : [],
      correctIndex: Math.max(0, Math.min(3, Number(parsed.correctIndex) || 0)),
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// ============================================================================
// Class 6-12 PDF Library & Generator (Notes, 40-Q Worksheet, Top 30 Bank)
// ============================================================================
app.post('/api/generate-pdf-content', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      pdfType = 'notes',
      board = 'CBSE',
      classLevel = 'Class 10',
      subject = 'Science',
      chapter = '',
      allowedChapters = [],
      deletedTopics = [],
      seenQuestions = [],
      randomSeed = '',
    } = req.body ?? {};

    const cleanType = ['notes', 'worksheet40', 'top30'].includes(String(pdfType))
      ? (String(pdfType) as 'notes' | 'worksheet40' | 'top30')
      : 'notes';
    const cleanChapter = String(chapter || '').slice(0, 200).trim();
    const cleanSeen = sanitizeSeenQuestions(seenQuestions);
    const cleanSeed = String(randomSeed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);

    if (!cleanChapter) {
      res.status(400).json({ error: 'Please select a chapter to generate this PDF.' });
      return;
    }

    const sylCtx = resolveActiveSyllabusContext(
      String(board || 'CBSE'),
      String(classLevel || 'Class 10'),
      String(subject || 'Science'),
      cleanChapter
    );
    const strictRules = buildStrictSyllabusRules(
      sylCtx,
      Array.isArray(allowedChapters) ? allowedChapters : undefined,
      Array.isArray(deletedTopics) ? deletedTopics : undefined
    );
    const antiRepeatBlock = buildAntiRepetitionBlock(cleanSeen, cleanSeed);

    if (cleanType === 'notes') {
      const notesPrompt = [
        `Create a publication-grade, print-ready A4 "Chapter Master Revision Notes & Formula/Keyword Sheet" for ${sylCtx.board} ${sylCtx.classLevel} ${sylCtx.subject} (${sylCtx.session}).`,
        `Target Chapter: "${cleanChapter}".`,
        strictRules,
        'Fill EVERY field richly and accurately strictly from the current NCERT/board textbook:',
        '- title: Official chapter sheet title',
        '- subtitle: Short revision subtitle (e.g., "Complete Master Notes · Formulas · Key Terms · Flow Diagram")',
        '- summary: Crisp 3-sentence big-picture summary of the entire chapter',
        '- conceptHighlights: 4–6 structured topic blocks, each with heading and 4–6 crisp bullet points covering EVERY major sub-topic & NCERT activity',
        '- formulaTable: 5–10 formulas/rules/laws/grammar structures/historical frameworks with name, formulaOrRule, unitOrCondition, and usage',
        '- comparisonTable: 1 high-yield comparison table (caption, 3–4 headers, 4–6 rows — e.g., Differences between key concepts, processes, or reactions)',
        '- diagramTitle & diagramFlowSteps: 4–6 sequential steps for a clean process flow / concept map SVG diagram',
        '- keyTerms: 6–10 exact board-scoring NCERT definitions/keywords',
        '- examTraps: 4–6 common mistakes students make in board exams',
        '- mnemonics: 3–5 memorable memory tricks / acronyms',
      ].join('\n\n');

      const response = await generateWithFallback({
        contents: notesPrompt,
        config: {
          maxOutputTokens: 12288,
          systemInstruction: `Stay 100% inside the ${sylCtx.session} ${sylCtx.board} syllabus and strictly exclude all deletedTopics. Return strictly valid JSON matching the schema. Use clean Unicode symbols (², ³, →, Δ, π, √, θ, °).`,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              summary: { type: 'string' },
              conceptHighlights: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    points: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['heading', 'points'],
                },
              },
              formulaTable: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    formulaOrRule: { type: 'string' },
                    unitOrCondition: { type: 'string' },
                    usage: { type: 'string' },
                  },
                  required: ['name', 'formulaOrRule', 'unitOrCondition', 'usage'],
                },
              },
              comparisonTable: {
                type: 'object',
                properties: {
                  caption: { type: 'string' },
                  headers: { type: 'array', items: { type: 'string' } },
                  rows: {
                    type: 'array',
                    items: { type: 'array', items: { type: 'string' } },
                  },
                },
                required: ['caption', 'headers', 'rows'],
              },
              diagramTitle: { type: 'string' },
              diagramFlowSteps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    detail: { type: 'string' },
                  },
                  required: ['label', 'detail'],
                },
              },
              keyTerms: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    definition: { type: 'string' },
                  },
                  required: ['term', 'definition'],
                },
              },
              examTraps: { type: 'array', items: { type: 'string' } },
              mnemonics: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'title',
              'subtitle',
              'summary',
              'conceptHighlights',
              'formulaTable',
              'comparisonTable',
              'diagramTitle',
              'diagramFlowSteps',
              'keyTerms',
              'examTraps',
              'mnemonics',
            ],
          },
        },
      });

      const parsed = JSON.parse(sanitizeJsonText(response.text));
      res.json({
        pdfType: 'notes',
        ...parsed,
        meta: {
          board: sylCtx.board,
          classLevel: sylCtx.classLevel,
          subject: sylCtx.subject,
          chapter: cleanChapter,
          session: sylCtx.session,
          generatedAt: new Date().toISOString(),
        },
      });
      return;
    }

    if (cleanType === 'worksheet40') {
      const part1Prompt = `Generate PART 1 ONLY of a 40-Question Practice Worksheet strictly from "${cleanChapter}" (20 Objective Questions, 1 mark each):
- EXACTLY 14 Concept/Numerical/Activity MCQs (type: "MCQ", section: "Part A: Objective MCQs", marks: 1, 4 options, correctIndex 0-3).
- EXACTLY 6 Assertion-Reasoning Questions (type: "Assertion-Reasoning", section: "Part B: Assertion-Reasoning", marks: 1, 4 standard A/B/C/D options).
Include concise answer + 1–2 line detailed markingScheme solution for each.`;

      const part2Prompt = `Generate PART 2 ONLY of a 40-Question Practice Worksheet strictly from "${cleanChapter}" (20 Subjective & Competency Questions):
- EXACTLY 10 Short Answer Questions (type: "Short Answer", section: "Part C: Short Answer Practice", 2–3 marks each, options: [], correctIndex: -1).
- EXACTLY 5 Long Answer Questions (type: "Long Answer", section: "Part D: Long Answer & Numericals", 5 marks each, options: [], correctIndex: -1).
- EXACTLY 5 Case-Study / Source-Based Competency Questions (type: "Case-Study", section: "Part E: Case-Based Competency", 4 marks each, rich 3-sentence casePassage, options: [], correctIndex: -1).
Provide clear step-by-step markingScheme points for EVERY question.`;

      const [rawP1, rawP2] = await Promise.all([
        generateQuestionBatch({
          sylCtx,
          strictRules,
          antiRepeatBlock,
          batchPrompt: part1Prompt,
          maxOutputTokens: 12288,
        }),
        generateQuestionBatch({
          sylCtx,
          strictRules,
          antiRepeatBlock,
          batchPrompt: part2Prompt,
          maxOutputTokens: 14336,
        }),
      ]);

      const questions = [
        ...rawP1.map((q, i) =>
          normalizeGeneratedQuestion(
            q,
            i,
            `ws40-a-${cleanSeed}`,
            i < 14 ? 'Part A: Objective MCQs' : 'Part B: Assertion-Reasoning',
            i < 14 ? 'MCQ' : 'Assertion-Reasoning',
            1,
            cleanChapter
          )
        ),
        ...rawP2.map((q, i) =>
          normalizeGeneratedQuestion(
            q,
            rawP1.length + i,
            `ws40-b-${cleanSeed}`,
            i < 10
              ? 'Part C: Short Answer Practice'
              : i < 15
              ? 'Part D: Long Answer & Numericals'
              : 'Part E: Case-Based Competency',
            i < 10 ? 'Short Answer' : i < 15 ? 'Long Answer' : 'Case-Study',
            i < 10 ? 2 : i < 15 ? 5 : 4,
            cleanChapter
          )
        ),
      ].map((q, idx) => ({ ...q, id: `ws40-${cleanSeed}-q${idx + 1}` }));

      const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
      res.json({
        pdfType: 'worksheet40',
        title: `${cleanChapter} — 40-Question Practice Worksheet & Detailed Solutions`,
        subtitle: `${sylCtx.board} · ${sylCtx.classLevel} · ${sylCtx.subject} · Session ${sylCtx.session}`,
        durationMinutes: 120,
        totalMarks,
        generalInstructions: [
          `Contains ${questions.length} graded practice questions covering every concept of "${cleanChapter}".`,
          'Part A & B test rapid accuracy (MCQs & Assertion-Reasoning).',
          'Part C, D & E build board-writing speed with Short, Long, and Case-Based competency questions.',
          'Complete detailed step-by-step solutions are separated onto the final pages for self-checking.',
        ],
        questions,
        meta: {
          board: sylCtx.board,
          classLevel: sylCtx.classLevel,
          subject: sylCtx.subject,
          chapter: cleanChapter,
          session: sylCtx.session,
          generatedAt: new Date().toISOString(),
        },
      });
      return;
    }

    // top30 PDF bank — reliable 2-step generation (16 obj/AR + 14 case/SA/LA = 30 questions)
    const t30Part1 = `Generate PART 1 ONLY of "Top 30 Most Likely ${sylCtx.session} Exam Questions" strictly from "${cleanChapter}" (16 High-Probability Objective Questions, 1 mark each):
- EXACTLY 10 Highest-Weightage NCERT Exemplar & Competency MCQs (type: "MCQ", section: "Section A: High-Probability MCQs", marks: 1, 4 options, correctIndex 0-3).
- EXACTLY 6 Tricky Assertion-Reasoning Questions (type: "Assertion-Reasoning", section: "Section B: Board Assertion-Reasoning", marks: 1, 4 standard A/B/C/D options).
Include concise answer + markingScheme explanation for each.`;

    const t30Part2 = `Generate PART 2 ONLY of "Top 30 Most Likely ${sylCtx.session} Exam Questions" strictly from "${cleanChapter}" (14 High-Weightage Competency & Subjective Questions):
- EXACTLY 4 Case-Study / Source-Based Competency Questions (type: "Case-Study", section: "Section C: Most Likely Case-Studies", marks: 4, concise 3-sentence casePassage, options: [], correctIndex: -1).
- EXACTLY 6 Repeated Short Answer Questions (type: "Short Answer", section: "Section D: High-Weightage Short Answers", marks: 3, options: [], correctIndex: -1).
- EXACTLY 4 Most-Repeated Long Answer Questions (type: "Long Answer", section: "Section E: Topper Long Answers", marks: 5, options: [], correctIndex: -1).
Include crisp step-by-step board markingScheme points totaling exact marks.`;

    const [rawT1, rawT2] = await Promise.all([
      generateQuestionBatch({
        sylCtx,
        strictRules,
        antiRepeatBlock,
        batchPrompt: t30Part1,
        maxOutputTokens: 12288,
      }),
      generateQuestionBatch({
        sylCtx,
        strictRules,
        antiRepeatBlock,
        batchPrompt: t30Part2,
        maxOutputTokens: 14336,
      }),
    ]);

    const questions = [
      ...rawT1.map((q, i) =>
        normalizeGeneratedQuestion(
          q,
          i,
          `t30-a-${cleanSeed}`,
          i < 10 ? 'Section A: High-Probability MCQs' : 'Section B: Board Assertion-Reasoning',
          i < 10 ? 'MCQ' : 'Assertion-Reasoning',
          1,
          cleanChapter
        )
      ),
      ...rawT2.map((q, i) =>
        normalizeGeneratedQuestion(
          q,
          rawT1.length + i,
          `t30-b-${cleanSeed}`,
          i < 4
            ? 'Section C: Most Likely Case-Studies'
            : i < 10
            ? 'Section D: High-Weightage Short Answers'
            : 'Section E: Topper Long Answers',
          i < 4 ? 'Case-Study' : i < 10 ? 'Short Answer' : 'Long Answer',
          i < 4 ? 4 : i < 10 ? 3 : 5,
          cleanChapter
        )
      ),
    ].map((q, idx) => ({ ...q, id: `top30pdf-${cleanSeed}-q${idx + 1}` }));

    const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
    res.json({
      pdfType: 'top30',
      title: `Top 30 Most Likely ${sylCtx.session} Exam Questions — ${cleanChapter}`,
      subtitle: `${sylCtx.board} · ${sylCtx.classLevel} · ${sylCtx.subject} Competency Bank`,
      durationMinutes: 150,
      totalMarks,
      generalInstructions: [
        `Curated highest-probability competency, Assertion-Reasoning, NCERT Exemplar, and long-answer questions for "${cleanChapter}".`,
        'Strictly aligned with the 2026–27 syllabus; zero deleted or out-of-syllabus topics.',
        'Official step-by-step marking scheme and model answers are provided on the final pages.',
      ],
      questions,
      meta: {
        board: sylCtx.board,
        classLevel: sylCtx.classLevel,
        subject: sylCtx.subject,
        chapter: cleanChapter,
        session: sylCtx.session,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// ============================================================================
// AI Study Mentor — Free 24/7 Doubt Solver & App Guide (English or Hinglish)
// ============================================================================
app.post('/api/mentor', async (req: Request, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;

  try {
    const {
      message = '',
      language = 'hinglish',
      board = 'CBSE',
      classLevel = 'Class 10',
      subject = 'Science',
      activeView = 'dashboard',
      weakSpots = [],
      questionContext = '',
      lastError = '',
    } = req.body ?? {};

    const cleanMsg = String(message || '').slice(0, 1200).trim();
    const cleanErr = String(lastError || '').slice(0, 400).trim();
    const cleanQuestionCtx = String(questionContext || '').slice(0, 1800).trim();
    const cleanWeakSpots = Array.isArray(weakSpots)
      ? weakSpots
          .map((w) => String(w || '').trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const langMode =
      language === 'english'
        ? 'simple clear English (student-friendly NCERT phrasing)'
        : 'friendly Hinglish (Hindi written in English script, mixed with exact English NCERT/board keywords)';
    const sylCtx = resolveActiveSyllabusContext(String(board), String(classLevel), String(subject));
    const todayStr = new Date().toISOString().slice(0, 10);

    if (!cleanMsg && !cleanErr && !cleanQuestionCtx) {
      res.status(400).json({ error: 'Ask a study question or pick a quick guide option.' });
      return;
    }

    const prompt = [
      `You are "AI Study Mentor", the Free 24/7 Doubt Solver & Board Exam Guide inside "Student Partner" (100% free Indian school exam prep app for Classes 6–12, Active Academic Session ${sylCtx.session}, Today: ${todayStr}).`,
      `Student Profile: ${sylCtx.board} · ${sylCtx.classLevel} · ${sylCtx.subject} · Currently on view: "${activeView}".`,
      cleanWeakSpots.length > 0
        ? `Student's Recorded Weak Spots (prioritize revising these when relevant): ${cleanWeakSpots.join(' | ')}`
        : 'No weak spots recorded yet — encourage starting a quick practice drill or sample paper.',
      `Reply language: ${langMode}. Keep the tone warm, motivating, structured, and crisp with short bullets or numbered steps. Maximum ~220 words (longer only if showing a full 5-mark model answer or 7-day plan).`,
      cleanQuestionCtx
        ? `SPECIFIC QUESTION CONTEXT (give a clear step-by-step NCERT explanation, highlight exact board keywords, and point out common student mistakes to avoid):\n${cleanQuestionCtx}`
        : '',
      cleanErr
        ? `The student encountered this app/network error: "${cleanErr}". Briefly explain why it happens and suggest tapping "Fix / Refresh app data" inside AI Study Mentor.`
        : '',
      `Student's request:\n"${cleanMsg || 'Guide me on what to study next for my exam.'}"`,
      'Task-specific guidance:',
      '- If asked "how to use this app" or "Guide Me Step-by-Step", give a numbered 4-step walkthrough covering Home Readiness Quiz -> Practice (Rapid 60s / Adaptive) -> 80-Mark Sample Papers -> Free PDF Library.',
      '- If asked for a "7-day exam plan" or "2027 Exam Plan", give a realistic Day 1 to Day 7 board-prep schedule personalized to their Class, Board, Session ' + sylCtx.session + ', and Weak Spots.',
      '- If asked to "Explain Any Chapter Simply", pick their current subject/chapter or ask which chapter they want and give a crisp 3-point NCERT summary + memory trick right away.',
      '- If asked for "today\'s top 5-mark board question", pick a fresh, high-weightage competency/board question strictly from the active ' + sylCtx.session + ' allowed syllabus (' + sylCtx.chapters.slice(0, 10).join(', ') + ') using today\'s date (' + todayStr + '), followed by crisp step-by-step marking-scheme bullets.',
      'Available app features (pick the single best recommendedView):',
      '- "generator": AI Exam Questions, 1-Page Cheat Sheet, Top 30 Likely, or Full 80-Mark Mock Paper Builder',
      '- "practice": 60-Second Rapid Fire Quiz, Adaptive Exam Trainer, Flashcards, & Weak-Area Coach',
      '- "papers": Sample Paper Hub (18 full 80-mark / 39-Q papers with Study Mode & CBT Exam Simulator)',
      '- "pdf-library": Class 6–12 PDF Library & Generator (Master Notes PDF, 40-Q Worksheet PDF, Top 30 Bank PDF)',
      '- "vault": Study Vault & saved Weak Spots',
      '- "dashboard": Home 2027 Exam Countdown & Daily 5-Mark Target',
      'Return strictly valid JSON with reply, recommendedView (one of: "generator", "practice", "papers", "pdf-library", "vault", "dashboard"), recommendedLabel (short 2–4 word button text), and suggestedFollowUps (2–3 short tap-to-ask questions).',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        temperature: 0.75,
        systemInstruction: `You are AI Study Mentor, strictly aligned to the ${sylCtx.session} ${sylCtx.board} NCERT curriculum. NEVER teach deleted topics (${sylCtx.deletedTopics.slice(0, 12).join(', ') || 'none'}). Return strictly valid JSON.`,
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            recommendedView: {
              type: 'string',
              enum: ['generator', 'practice', 'papers', 'pdf-library', 'vault', 'dashboard'],
            },
            recommendedLabel: { type: 'string' },
            suggestedFollowUps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['reply', 'recommendedView', 'recommendedLabel', 'suggestedFollowUps'],
        },
      },
    });

    const parsed = JSON.parse(sanitizeJsonText(response.text));
    res.json({
      reply: String(parsed.reply || 'Start with a 60s Rapid Fire sprint or open an 80-mark sample paper!'),
      recommendedView: parsed.recommendedView || 'papers',
      recommendedLabel: String(parsed.recommendedLabel || 'Open Sample Papers'),
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.slice(0, 3).map(String)
        : [],
      session: sylCtx.session,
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
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          return next();
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          );
        res.type('application/javascript').set('Cache-Control', 'no-cache').send(patched);
      } catch {
        next();
      }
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
