import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Crown,
  Flame,
  Loader2,
  Lock,
  Printer,
  XCircle,
} from 'lucide-react';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import { studyApi } from '../services/api';
import type {
  ExamQuestion,
  GeneratedPaper,
  MissedQuestion,
  StudentProfile,
  VaultItem,
} from '../types/study';
import { HandwritingGrader } from './HandwritingGrader';
import { PrintableBoardPaper } from './PrintableBoardPaper';
import { SyllabusBadge } from './SyllabusBadge';

interface Top30QuestionsPanelProps {
  profile: StudentProfile;
  freeHandwritingScansLeft: number;
  onConsumeFreeScan: () => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onSaveToVault: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
  onOpenPro: () => void;
  onShowToast: (msg: string) => void;
}

export function Top30QuestionsPanel({
  profile,
  freeHandwritingScansLeft,
  onConsumeFreeScan,
  onRecordQuestionAttempt,
  onSaveToVault,
  onOpenPro,
  onShowToast,
}: Top30QuestionsPanelProps) {
  const {
    boards,
    classes,
    activeSession,
    normalizeBoard,
    getSubjects,
    getChapters,
    getSubjectEntry,
  } = useMasterSyllabus();

  const [board, setBoard] = useState(() => normalizeBoard(profile.board));
  const [classLevel, setClassLevel] = useState(profile.classLevel);
  const subjects = useMemo(() => getSubjects(board, classLevel), [getSubjects, board, classLevel]);
  const [subject, setSubject] = useState(subjects[0] || 'Science');
  const chapters = useMemo(
    () => getChapters(board, classLevel, subject),
    [getChapters, board, classLevel, subject]
  );
  const [chapter, setChapter] = useState(chapters[0] || '');
  const activeEntry = useMemo(
    () => getSubjectEntry(board, classLevel, subject),
    [getSubjectEntry, board, classLevel, subject]
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paper, setPaper] = useState<GeneratedPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.includes(subject)) {
      const nextSubj = subjects[0];
      setSubject(nextSubj);
      setChapter(getChapters(board, classLevel, nextSubj)[0] || '');
    } else if (chapters.length > 0 && !chapters.includes(chapter)) {
      setChapter(chapters[0]);
    }
  }, [subjects, subject, chapters, chapter, board, classLevel, getChapters]);

  const handleGenerate = async () => {
    if (!profile.isPro) {
      onOpenPro();
      return;
    }
    setLoading(true);
    setError(null);
    setAnswers({});
    setRevealed({});
    setShowAllAnswers(false);
    try {
      const res = await studyApi.generateQuestions({
        classLevel,
        board,
        subject,
        chapter: chapter || subject,
        mode: 'top30',
        difficulty: 'Hard',
        totalMarks: 60,
      });
      setPaper(res);
      onShowToast('Top 30 High-Probability 2026–27 questions ready!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate Top 30 questions right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePickMcq = (q: ExamQuestion, optIdx: number) => {
    if (answers[q.id] !== undefined) return;
    const isCorrect = optIdx === q.correctIndex;
    setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
    setRevealed((prev) => ({ ...prev, [q.id]: true }));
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
      fireCelebrationConfetti();
      onShowToast('Correct! +10 XP');
    } else {
      onShowToast('Saved to Weak Spots in Study Vault');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-gradient-to-br from-amber-50/90 via-white to-indigo-50/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-indigo-950/25 p-5 sm:p-6 space-y-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Flame className="w-4 h-4 shrink-0" />
                <span>High-Probability Exam Predictor (Pro)</span>
              </span>
              <SyllabusBadge
                session={activeEntry?.session || activeSession}
                isCustom={Boolean(activeEntry?.isCustom)}
              />
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white">
              Top 30 Most Likely {activeSession} Exam Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Highest-weightage Competency, Assertion-Reasoning, Case-Study, and NCERT Exemplar
              questions locked strictly to your selected chapter — with step-by-step board marking
              schemes and printable PDF export.
            </p>
          </div>
          {!profile.isPro && (
            <button
              type="button"
              onClick={onOpenPro}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Crown className="w-4 h-4" />
              <span>Unlock Pass (₹99)</span>
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Board
            </label>
            <select
              value={board}
              onChange={(e) => setBoard(normalizeBoard(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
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
              Class
            </label>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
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
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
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
              Chapter
            </label>
            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {chapters.length > 0 ? (
                chapters.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))
              ) : (
                <option value="">General Chapter</option>
              )}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Includes: 10 Exemplar MCQs · 6 Assertion-Reasoning · 4 Case Studies · 6 Short · 4 Long
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : !profile.isPro ? (
              <Lock className="w-4 h-4" />
            ) : (
              <Flame className="w-4 h-4" />
            )}
            <span>
              {loading
                ? 'Predicting Top 30 Questions...'
                : profile.isPro
                ? 'Generate Top 30 Likely Questions'
                : 'Unlock Top 30 Mode (₹99 Pass)'}
            </span>
          </button>
        </div>

        {error && (
          <p className="text-sm text-rose-600 dark:text-rose-400 font-medium">{error}</p>
        )}
      </div>

      {paper && (
        <>
          <PrintableBoardPaper
            board={paper.meta?.board || board}
            classLevel={paper.meta?.classLevel || classLevel}
            subject={paper.meta?.subject || subject}
            title={paper.title}
            year={paper.meta?.session || activeSession}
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

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 no-print space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  High-Probability Set · {paper.meta?.board || board} ·{' '}
                  {paper.meta?.classLevel || classLevel} · {paper.meta?.subject || subject}
                </p>
                <h3 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                  {paper.title}
                </h3>
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {paper.questions.length} Predicted Questions · {paper.totalMarks} Marks
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSaveToVault({
                      kind: 'paper',
                      title: paper.title,
                      subject,
                      chapter: chapter || subject,
                      classLevel,
                      paper,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Save to Vault</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllAnswers((s) => !s)}
                  className="px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {showAllAnswers ? 'Hide Answer Key' : 'Show Full Answer Key'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download Printable PDF</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {paper.questions.map((q, idx) => {
                const picked = answers[q.id];
                const isOpen = showAllAnswers || Boolean(revealed[q.id]);
                return (
                  <div key={q.id || idx} className="py-5 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {q.section} · {q.type} · {q.difficulty}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>
                    {q.casePassage && (
                      <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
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
                      <div className="mt-3 grid sm:grid-cols-2 gap-2.5 text-sm">
                        {q.options.map((opt, oi) => {
                          const isRight = oi === q.correctIndex;
                          const isPicked = picked === oi;
                          let cls =
                            'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400';
                          if (picked !== undefined || showAllAnswers) {
                            if (isRight) {
                              cls =
                                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                            } else if (isPicked) {
                              cls =
                                'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                            }
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => handlePickMcq(q, oi)}
                              className={`text-left px-3.5 py-2.5 min-h-[42px] rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                            >
                              <span>
                                <span className="font-mono text-xs mr-2 opacity-70">
                                  ({String.fromCharCode(97 + oi)})
                                </span>
                                {opt}
                              </span>
                              {(picked !== undefined || showAllAnswers) && isRight && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              {picked !== undefined && isPicked && !isRight && (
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
                        className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Reveal Marking-Scheme Answer
                      </button>
                    )}

                    {isOpen && (
                      <div className="mt-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-sm">
                        <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                          Step-by-Step Marking Scheme Answer
                        </p>
                        <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                          {q.answer}
                        </p>
                        {q.markingScheme.length > 0 && (
                          <ul className="mt-2 list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                            {q.markingScheme.map((m, mi) => (
                              <li key={mi}>{m}</li>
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
                        isPro={profile.isPro}
                        freeScansLeft={freeHandwritingScansLeft}
                        onConsumeFreeScan={onConsumeFreeScan}
                        onOpenPro={onOpenPro}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
