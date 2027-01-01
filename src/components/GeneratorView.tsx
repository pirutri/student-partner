import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  FileUp,
  Flame,
  Loader2,
  Printer,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  generateRandomSeed,
  makeSeenChapterKey,
  useProgress,
} from '../context/ProgressContext';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import { studyApi } from '../services/api';
import { SyllabusBadge } from './SyllabusBadge';
import type {
  CheatSheet,
  ExamQuestion,
  FileAttachment,
  GeneratedPaper,
  MissedQuestion,
  StudentProfile,
  VaultItem,
} from '../types/study';
import { getDailyRotationContext, smoothScrollToElement } from '../utils/academicEngine';
import { AdSlotBottom, AdSlotHeader } from './AdSlotBanner';
import { GuidedStepBar } from './GuidedStepBar';
import { HandwritingGrader } from './HandwritingGrader';
import { PrintableBoardPaper } from './PrintableBoardPaper';
import { RecommendedBooksCard } from './RecommendedBooksCard';
import { WhatsAppShareButton } from './WhatsAppShareButton';

interface GeneratorViewProps {
  initialTab: 'questions' | 'cheatsheet' | 'top30' | 'mock';
  profile: StudentProfile;
  onConsumeGeneration: () => void;
  onConsumeFreeScan: () => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onSaveToVault: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
  onShowToast: (msg: string) => void;
}

export function GeneratorView({
  initialTab,
  profile,
  onConsumeGeneration,
  onConsumeFreeScan,
  onRecordQuestionAttempt,
  onSaveToVault,
  onShowToast,
}: GeneratorViewProps) {
  const { getSeenQuestions, recordSeenQuestions } = useProgress();
  const {
    boards,
    classes,
    activeSession,
    normalizeBoard,
    getSubjects,
    getChapters,
    getDeletedTopics,
    getSubjectEntry,
  } = useMasterSyllabus();
  const [tab, setTab] = useState<'questions' | 'cheatsheet' | 'top30' | 'mock'>(initialTab);
  const [classLevel, setClassLevel] = useState(profile.classLevel);
  const [board, setBoard] = useState(() => normalizeBoard(profile.board));
  const subjects = useMemo(() => getSubjects(board, classLevel), [getSubjects, board, classLevel]);
  const [subject, setSubject] = useState(subjects[0] || 'Science');
  const activeSubjectEntry = useMemo(
    () => getSubjectEntry(board, classLevel, subject),
    [getSubjectEntry, board, classLevel, subject]
  );
  const chapters = useMemo(
    () => getChapters(board, classLevel, subject),
    [getChapters, board, classLevel, subject]
  );
  const deletedTopics = useMemo(
    () => getDeletedTopics(board, classLevel, subject),
    [getDeletedTopics, board, classLevel, subject]
  );
  const [chapter, setChapter] = useState(chapters[0] || '');
  const [customTopic, setCustomTopic] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Moderate' | 'Hard' | 'Mixed'>('Mixed');
  const [mockMarks, setMockMarks] = useState<40 | 80>(40);
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paper, setPaper] = useState<GeneratedPaper | null>(null);
  const [cheatSheet, setCheatSheet] = useState<CheatSheet | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.includes(subject)) {
      const nextSubj = subjects[0];
      setSubject(nextSubj);
      setChapter(getChapters(board, classLevel, nextSubj)[0] || '');
    } else if (chapters.length > 0 && !chapters.includes(chapter)) {
      setChapter(chapters[0]);
    }
  }, [subjects, subject, chapters, chapter, board, classLevel, getChapters]);

  const handleClassChange = (nextClass: string) => {
    setClassLevel(nextClass);
    const nextSubjects = getSubjects(board, nextClass);
    const firstSubj = nextSubjects.includes(subject) ? subject : nextSubjects[0] || 'Science';
    setSubject(firstSubj);
    const nextChaps = getChapters(board, nextClass, firstSubj);
    setChapter(nextChaps[0] || '');
  };

  const handleBoardChange = (nextBoardRaw: string) => {
    const nextBoard = normalizeBoard(nextBoardRaw);
    setBoard(nextBoard);
    const nextSubjects = getSubjects(nextBoard, classLevel);
    const firstSubj = nextSubjects.includes(subject) ? subject : nextSubjects[0] || 'Science';
    setSubject(firstSubj);
    const nextChaps = getChapters(nextBoard, classLevel, firstSubj);
    setChapter(nextChaps[0] || '');
  };

  const handleSubjectChange = (nextSubject: string) => {
    setSubject(nextSubject);
    const nextChaps = getChapters(board, classLevel, nextSubject);
    setChapter(nextChaps[0] || '');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Please choose an image or PDF smaller than 6 MB.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Supported uploads: JPG, PNG, WebP note photos, or PDF pages.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        mimeType: file.type,
        data: String(reader.result || ''),
        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      });
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    const activeTopic = customTopic.trim() || chapter;
    if (!activeTopic && !sourceText.trim() && !attachment) {
      setError('Choose a chapter, paste notes, or attach a PDF/photo.');
      return;
    }

    setLoading(true);
    setError(null);
    setAnswers({});
    setRevealed({});
    setShowAnswerKey(false);

    try {
      if (tab === 'cheatsheet') {
        const res = await studyApi.generateCheatSheet({
          classLevel,
          board,
          subject,
          chapter: activeTopic,
          sourceText,
          attachment,
        });
        setCheatSheet(res);
        setPaper(null);
        onConsumeGeneration();
        onShowToast('Cheat sheet ready!');
      } else {
        const chapterKey = makeSeenChapterKey(board, classLevel, subject, activeTopic || subject);
        const res = await studyApi.generateQuestions({
          classLevel,
          board,
          subject,
          chapter: activeTopic,
          sourceText,
          difficulty: tab === 'top30' ? 'Hard' : difficulty,
          mode:
            tab === 'top30'
              ? 'top30'
              : tab === 'mock'
              ? mockMarks === 80
                ? 'mock_80'
                : 'mock_40'
              : 'practice',
          totalMarks: tab === 'top30' ? 60 : tab === 'mock' ? mockMarks : 15,
          attachment,
          allowedChapters: chapters,
          deletedTopics,
          seenQuestions: getSeenQuestions(chapterKey),
          randomSeed: generateRandomSeed(),
        });
        if (Array.isArray(res.questions) && res.questions.length > 0) {
          recordSeenQuestions(
            chapterKey,
            res.questions.map((q) => q.question)
          );
        }
        setPaper(res);
        setCheatSheet(null);
        onConsumeGeneration();
        smoothScrollToElement('generated-questions-start', 120);
        onShowToast('Questions Ready! Scroll down to solve & earn XP');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectMcq = (q: ExamQuestion, idx: number) => {
    if (answers[q.id] !== undefined) return;
    const isCorrect = idx === q.correctIndex;
    const nextAnswers = { ...answers, [q.id]: idx };
    setAnswers(nextAnswers);
    setRevealed((r) => ({ ...r, [q.id]: true }));

    onRecordQuestionAttempt({
      isCorrect,
      missed: isCorrect
        ? undefined
        : {
            id: q.id,
            subject,
            topic: q.topic || chapter || 'General',
            question: q.question,
            correctAnswer: q.options[q.correctIndex] || q.answer,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.answer,
          },
    });
    if (isCorrect) {
      onShowToast('Correct! +10 XP');
    } else {
      onShowToast('+2 XP · Saved to Weak Spots');
    }

    if (paper) {
      const mcqList = paper.questions.filter((item) => item.options.length > 0);
      if (mcqList.length > 0 && mcqList.every((item) => nextAnswers[item.id] !== undefined)) {
        const rightCount = mcqList.filter(
          (item) => nextAnswers[item.id] === item.correctIndex
        ).length;
        const pct = Math.round((rightCount / mcqList.length) * 100);
        if (pct >= 80) {
          fireCelebrationConfetti();
          onShowToast(`Awesome! You scored ${pct}% on this set.`);
        }
      }
    }
  };

  const handleSaveCurrent = () => {
    if (paper) {
      onSaveToVault({
        kind: 'paper',
        title: paper.title,
        subject,
        chapter: customTopic.trim() || chapter || 'Custom Notes',
        classLevel,
        paper,
      });
    } else if (cheatSheet) {
      onSaveToVault({
        kind: 'cheatsheet',
        title: cheatSheet.title,
        subject,
        chapter: customTopic.trim() || chapter || 'Custom Notes',
        classLevel,
        cheatSheet,
      });
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <div className="mb-1.5">
            <SyllabusBadge
              session={activeSubjectEntry?.session || activeSession}
              isCustom={Boolean(activeSubjectEntry?.isCustom)}
            />
          </div>
          <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
            AI Study & Exam Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            50% Competency-Based · 20% MCQs · 30% Subjective — locked strictly to your chapter.
          </p>
        </div>

        <div className="flex max-w-full overflow-x-auto whitespace-nowrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          {[
            { id: 'questions' as const, label: 'Exam Questions' },
            { id: 'cheatsheet' as const, label: 'Cheat Sheet' },
            { id: 'top30' as const, label: 'Top 30 Likely' },
            { id: 'mock' as const, label: 'Mock Paper' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <GuidedStepBar
        currentStep={paper || cheatSheet ? 3 : loading ? 2 : 1}
        step2Label="Tap Generate"
        step3Label="Solve & Download PDF"
      />

      <AdSlotHeader />

      {/* Controls Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 no-print">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Class
            </label>
            <select
              value={classLevel}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Board / Exam
            </label>
            <select
              value={board}
              onChange={(e) => handleBoardChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {boards.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {tab === 'mock' ? 'Total Marks' : 'Difficulty'}
            </label>
            {tab === 'mock' ? (
              <select
                value={mockMarks}
                onChange={(e) => setMockMarks(Number(e.target.value) as 40 | 80)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
              >
                <option value={40}>40 Marks (Half-Yearly)</option>
                <option value={80}>80 Marks (Full 39-Q Board Paper · Sec A–E)</option>
              </select>
            ) : (
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'Easy' | 'Moderate' | 'Hard' | 'Mixed')
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
              >
                <option value="Mixed">Mixed (Board Pattern)</option>
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
                <option value="Hard">Hard / HOTS</option>
              </select>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Syllabus Chapter
            </label>
            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {chapters.length > 0 ? (
                chapters.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))
              ) : (
                <option value="">General Topic</option>
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Or enter a custom topic
            </label>
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="e.g., Newton's Laws, Photosynthesis, Integration"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            />
          </div>
        </div>

        {tab === 'top30' && (
          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Top 30 Most Likely {activeSession} Exam Questions:</strong> Generates the
              highest-weightage NCERT Exemplar, Competency, Assertion-Reasoning, Case-Study, and
              Long Answer questions strictly from the selected chapter with exact step-by-step
              marking schemes.
            </p>
          </div>
        )}

        {activeSubjectEntry && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeSubjectEntry.bookTitle || `${board} ${subject}`} · {chapters.length} Official Chapters
              </span>
              <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                {activeSubjectEntry.competencyRatio}
              </span>
            </div>
            {deletedTopics.length > 0 && (
              <p className="text-[11px] text-rose-700 dark:text-rose-400">
                Blocked deleted topics ({deletedTopics.length}): {deletedTopics.slice(0, 4).join(', ')}
                {deletedTopics.length > 4 ? ` +${deletedTopics.length - 4} more` : ''}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Paste chapter text or messy notes (optional)
          </label>
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            rows={4}
            placeholder="Paste textbook paragraphs, lecture notes, or key points here..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Attach Note Photo / PDF</span>
            </button>
            {attachment && (
              <div className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="max-w-[180px] truncate font-medium">{attachment.name}</span>
                <span className="text-slate-400">{attachment.sizeLabel}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-rose-500 hover:text-rose-600 cursor-pointer"
                  aria-label="Remove attachment"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              100% Free · Unlimited
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : tab === 'top30' ? (
                <Flame className="w-4 h-4" />
              ) : null}
              <span>
                {loading
                  ? tab === 'top30'
                    ? 'Predicting Top 30...'
                    : 'Building...'
                  : tab === 'cheatsheet'
                  ? 'Create Cheat Sheet'
                  : tab === 'top30'
                  ? 'Generate Top 30 Likely Questions'
                  : tab === 'mock'
                  ? `Build ${mockMarks}-Mark Paper`
                  : 'Generate Questions'}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Generated Question Paper */}
      {paper && (
        <>
          <PrintableBoardPaper
            board={paper.meta?.board || board}
            classLevel={paper.meta?.classLevel || classLevel}
            subject={paper.meta?.subject || subject}
            title={paper.title}
            year={activeSession}
            totalMarks={paper.totalMarks}
            durationMinutes={paper.durationMinutes}
            generalInstructions={paper.generalInstructions}
            questions={paper.questions.map((q, idx) => ({
              qNo: idx + 1,
              section: q.section,
              type: q.type,
              marks: q.marks,
              casePassage: q.casePassage,
              question: q.question,
              options: q.options || [],
              correctAnswer: q.options?.length ? q.options[q.correctIndex] || q.answer : q.answer,
              markingScheme: q.markingScheme || [],
            }))}
          />
          <div
            id="generated-questions-start"
            className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 no-print space-y-6"
          >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {paper.meta?.board || board} · {paper.meta?.classLevel || classLevel} ·{' '}
                {paper.meta?.subject || subject} · Daily Focus: {getDailyRotationContext().lensTitle}
              </p>
              <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                {paper.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Maximum Marks: {paper.totalMarks} · Duration: {paper.durationMinutes} min ·{' '}
                {paper.questions.length} Questions
              </p>
            </div>

            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={handleSaveCurrent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Save to Vault</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAnswerKey((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {showAnswerKey ? 'Hide Answer Key' : 'Show Full Answer Key'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Download Printable Exam PDF</span>
              </button>
            </div>
          </div>

          {paper.generalInstructions.length > 0 && (
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                General Instructions:
              </p>
              <ul className="list-disc list-inside space-y-0.5">
                {paper.generalInstructions.map((ins, i) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {paper.questions.map((q, idx) => {
              const picked = answers[q.id];
              const isOpen = showAnswerKey || Boolean(revealed[q.id]);
              return (
                <div key={q.id} className="py-5 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {q.section} · {q.type} · {q.difficulty} · {q.topic}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                    </span>
                  </div>

                  {q.casePassage && (
                    <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      <p className="text-xs font-semibold text-slate-500 mb-1">
                        Read the passage carefully:
                      </p>
                      {q.casePassage}
                    </div>
                  )}

                  <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
                    <span className="font-mono mr-2 text-indigo-600 dark:text-indigo-400">
                      Q{idx + 1}.
                    </span>
                    {q.question}
                  </p>

                  {q.options && q.options.length > 0 && (
                    <div className="mt-3.5 grid sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isRight = optIdx === q.correctIndex;
                        const isChosen = picked === optIdx;
                        let cls =
                          'border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-800 dark:text-slate-200';
                        if (picked !== undefined) {
                          if (isRight) {
                            cls =
                              'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                          } else if (isChosen) {
                            cls =
                              'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                          }
                        }
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleSelectMcq(q, optIdx)}
                            className={`text-left px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                          >
                            <span>
                              <span className="font-mono text-xs mr-2 opacity-70">
                                ({String.fromCharCode(97 + optIdx)})
                              </span>
                              {opt}
                            </span>
                            {picked !== undefined && isRight && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                            {picked !== undefined && isChosen && !isRight && (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!isOpen && (
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => ({ ...r, [q.id]: true }))}
                      className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer no-print"
                    >
                      Reveal Marking-Scheme Answer
                    </button>
                  )}

                  {isOpen && (
                    <div className="mt-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/60 p-4 text-sm">
                      <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Marking Scheme Answer
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                        {q.answer}
                      </p>
                      {q.markingScheme.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                          {q.markingScheme.map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {(!q.options || q.options.length === 0) && q.marks >= 2 && (
                    <HandwritingGrader
                      question={q.question}
                      marks={q.marks}
                      markingScheme={q.markingScheme || []}
                      officialAnswer={q.answer}
                      board={paper.meta?.board || board}
                      subject={paper.meta?.subject || subject}
                      onConsumeFreeScan={onConsumeFreeScan}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              Share this generated paper with classmates on WhatsApp — 100% free to practice & print!
            </p>
            <WhatsAppShareButton
              title={paper.title}
              subtitle={`${paper.meta?.board || board} ${paper.meta?.classLevel || classLevel} ${paper.meta?.subject || subject} · ${paper.totalMarks} Marks / ${paper.questions.length} Qs`}
            />
          </div>
          <RecommendedBooksCard
            board={paper.meta?.board || board}
            classLevel={paper.meta?.classLevel || classLevel}
            subject={paper.meta?.subject || subject}
          />
          <AdSlotBottom />
        </div>
        </>
      )}

      {/* Generated 1-Page Cheat Sheet */}
      {cheatSheet && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 print-paper space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                1-Page Quick Cheat Sheet · {cheatSheet.meta?.classLevel || classLevel} ·{' '}
                {cheatSheet.meta?.subject || subject}
              </p>
              <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                {cheatSheet.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {cheatSheet.summary}
              </p>
            </div>
            <div className="flex gap-2 no-print">
              <button
                type="button"
                onClick={handleSaveCurrent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4 text-emerald-600" />
                <span>Save to Vault</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {cheatSheet.formulas.length > 0 && (
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-3">
                  Key Formulas & Rules
                </h3>
                <div className="space-y-2.5">
                  {cheatSheet.formulas.map((f, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5"
                    >
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {f.label}
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                        {f.expression}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{f.usage}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cheatSheet.definitions.length > 0 && (
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-3">
                  Must-Know Definitions
                </h3>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl px-4">
                  {cheatSheet.definitions.map((d, i) => (
                    <div key={i} className="py-3">
                      <dt className="text-sm font-semibold text-slate-900 dark:text-white">
                        {d.term}
                      </dt>
                      <dd className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {d.meaning}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {cheatSheet.keyDatesAndFacts.length > 0 && (
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-3">
                  Key Dates & High-Yield Facts
                </h3>
                <ul className="space-y-2 text-sm">
                  {cheatSheet.keyDatesAndFacts.map((k, i) => (
                    <li
                      key={i}
                      className="flex gap-3 border-b border-slate-100 dark:border-slate-800 pb-2"
                    >
                      <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                        {k.key}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{k.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-5">
              {cheatSheet.memoryTricks.length > 0 && (
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-2">
                    Memory Tricks
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                    {cheatSheet.memoryTricks.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {cheatSheet.examTips.length > 0 && (
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-2">
                    Exam Traps to Avoid
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                    {cheatSheet.examTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {cheatSheet && (
        <div className="space-y-5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              Share this 1-page cheat sheet with friends on WhatsApp!
            </p>
            <WhatsAppShareButton
              title={cheatSheet.title}
              subtitle={`${cheatSheet.meta?.classLevel || classLevel} ${cheatSheet.meta?.subject || subject} Quick Revision Cheat Sheet`}
            />
          </div>
          <RecommendedBooksCard
            board={board}
            classLevel={cheatSheet.meta?.classLevel || classLevel}
            subject={cheatSheet.meta?.subject || subject}
          />
          <AdSlotBottom />
        </div>
      )}
    </div>
  );
}
