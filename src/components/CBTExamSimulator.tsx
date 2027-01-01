import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Printer,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import type { OfficialPaper } from '../data/officialPapers';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import type { MissedQuestion } from '../types/study';
import { AdSlotBottom } from './AdSlotBanner';
import { AskSaarthiButton } from './AskSaarthiButton';
import { HandwritingGrader } from './HandwritingGrader';
import { PrintableBoardPaper } from './PrintableBoardPaper';
import { RecommendedBooksCard } from './RecommendedBooksCard';
import { WhatsAppShareButton } from './WhatsAppShareButton';

interface CBTExamSimulatorProps {
  paper: OfficialPaper;
  onExit: () => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onShowToast: (msg: string) => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CBTExamSimulator({
  paper,
  onExit,
  onRecordQuestionAttempt,
  onShowToast,
}: CBTExamSimulatorProps) {
  const totalSeconds = Math.max(60, paper.durationMinutes * 60);
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, string>>({});
  const [subjectiveNotes, setSubjectiveNotes] = useState<Record<number, string>>({});
  const [reviewFlags, setReviewFlags] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [timeTakenSec, setTimeTakenSec] = useState(0);
  const hasAutoSubmittedRef = useRef(false);

  const isAnswered = useCallback(
    (qNo: number, hasOptions: boolean) => {
      if (hasOptions) return mcqAnswers[qNo] !== undefined;
      return Boolean(subjectiveNotes[qNo]?.trim());
    },
    [mcqAnswers, subjectiveNotes]
  );

  const submitExam = useCallback(
    (reason: 'manual' | 'timeout' = 'manual') => {
      if (hasAutoSubmittedRef.current) return;
      hasAutoSubmittedRef.current = true;
      setSubmitted(true);
      setConfirmSubmit(false);
      setTimeTakenSec(Math.max(0, totalSeconds - secondsLeft));

      let rightMcqs = 0;
      let savedWeak = 0;

      for (const q of paper.questions) {
        if (q.options.length > 0) {
          const picked = mcqAnswers[q.qNo];
          const isCorrect = picked === q.correctAnswer;
          if (isCorrect) {
            rightMcqs += 1;
            onRecordQuestionAttempt({ isCorrect: true });
          } else {
            savedWeak += 1;
            onRecordQuestionAttempt({
              isCorrect: false,
              missed: {
                id: `${paper.id}-q${q.qNo}`,
                subject: paper.subject,
                topic: `${paper.classLevel} · ${q.section}`,
                question: q.question,
                correctAnswer: q.correctAnswer,
                options: q.options,
                correctIndex: q.options.indexOf(q.correctAnswer),
                explanation: q.markingScheme.join(' '),
              },
            });
          }
        }
      }

      if (rightMcqs > 0) {
        fireCelebrationConfetti();
      }

      const prefix = reason === 'timeout' ? 'Time up — exam auto-submitted!' : 'Exam submitted!';
      onShowToast(
        savedWeak > 0
          ? `${prefix} +${rightMcqs * 10} XP · ${savedWeak} wrong/skipped saved to Weak Spots`
          : `${prefix} +${rightMcqs * 10} XP`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [mcqAnswers, onRecordQuestionAttempt, onShowToast, paper, secondsLeft, totalSeconds]
  );

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => submitExam('timeout'), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted, submitExam]);

  const counts = useMemo(() => {
    let answered = 0;
    let marked = 0;
    let unanswered = 0;
    for (const q of paper.questions) {
      const flag = Boolean(reviewFlags[q.qNo]);
      const ans = isAnswered(q.qNo, q.options.length > 0);
      if (flag) marked += 1;
      if (ans) answered += 1;
      else unanswered += 1;
    }
    return { answered, marked, unanswered };
  }, [isAnswered, paper.questions, reviewFlags]);

  const sectionBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        section: string;
        totalQs: number;
        totalMarks: number;
        mcqTotal: number;
        mcqCorrect: number;
        mcqWrong: number;
        subjectiveDone: number;
        subjectiveTotal: number;
      }
    >();

    for (const q of paper.questions) {
      const entry = map.get(q.section) || {
        section: q.section,
        totalQs: 0,
        totalMarks: 0,
        mcqTotal: 0,
        mcqCorrect: 0,
        mcqWrong: 0,
        subjectiveDone: 0,
        subjectiveTotal: 0,
      };
      entry.totalQs += 1;
      entry.totalMarks += q.marks;
      if (q.options.length > 0) {
        entry.mcqTotal += 1;
        if (mcqAnswers[q.qNo] === q.correctAnswer) entry.mcqCorrect += 1;
        else entry.mcqWrong += 1;
      } else {
        entry.subjectiveTotal += 1;
        if (subjectiveNotes[q.qNo]?.trim()) entry.subjectiveDone += 1;
      }
      map.set(q.section, entry);
    }
    return Array.from(map.values());
  }, [mcqAnswers, paper.questions, subjectiveNotes]);

  const totalMcqs = paper.questions.filter((q) => q.options.length > 0).length;
  const totalMcqRight = paper.questions.filter(
    (q) => q.options.length > 0 && mcqAnswers[q.qNo] === q.correctAnswer
  ).length;
  const mcqPct = totalMcqs > 0 ? Math.round((totalMcqRight / totalMcqs) * 100) : 0;

  const generalInstructions = useMemo(
    () => [
      `This paper is structured strictly per the ${paper.board} ${paper.year} blueprint (${paper.blueprintSummary}).`,
      `All ${paper.questions.length} questions are shown with section-wise marks indicated in brackets.`,
      'Attempt MCQs carefully. Use a notebook for 2-, 3-, 4-, and 5-mark subjective answers and scan them afterward for AI grading.',
    ],
    [paper]
  );

  const currentQ = paper.questions[currentIdx];

  const timerTone =
    secondsLeft <= 300
      ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900'
      : secondsLeft <= 900
      ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900'
      : 'text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

  if (submitted) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sample Paper Hub</span>
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Download Printable Exam PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hasAutoSubmittedRef.current = false;
                setSubmitted(false);
                setSecondsLeft(totalSeconds);
                setCurrentIdx(0);
                setMcqAnswers({});
                setSubjectiveNotes({});
                setReviewFlags({});
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retake Exam</span>
            </button>
          </div>
        </div>

        {/* Printable Official Layout */}
        <PrintableBoardPaper
          board={paper.board}
          classLevel={paper.classLevel}
          subject={paper.subject}
          title={paper.title}
          year={paper.year}
          totalMarks={paper.totalMarks}
          durationMinutes={paper.durationMinutes}
          generalInstructions={generalInstructions}
          questions={paper.questions}
        />

        {/* Scorecard */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                CBT Exam Completed · {paper.board} {paper.year}
              </p>
              <h1 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                {paper.title}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Time taken: <span className="font-mono font-semibold">{formatClock(timeTakenSec)}</span> ·
                Wrong & skipped objective questions were automatically saved to{' '}
                <strong className="text-amber-600 dark:text-amber-400">Weak Spots</strong> in your Study Vault.
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Objective Score</p>
              <p className="font-mono tabular-nums font-extrabold text-4xl text-indigo-600 dark:text-indigo-400">
                {totalMcqRight} / {totalMcqs}
              </p>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {mcqPct}% accuracy · +{totalMcqRight * 10} XP
              </p>
            </div>
          </div>

          {/* 4 Quick Stat Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5">
              <p className="text-xs text-emerald-700 dark:text-emerald-400">Answered</p>
              <p className="font-mono font-bold text-2xl text-emerald-800 dark:text-emerald-200">
                {counts.answered}
              </p>
            </div>
            <div className="rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 p-3.5">
              <p className="text-xs text-purple-700 dark:text-purple-400">Marked Review</p>
              <p className="font-mono font-bold text-2xl text-purple-800 dark:text-purple-200">
                {counts.marked}
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3.5">
              <p className="text-xs text-slate-600 dark:text-slate-400">Unanswered</p>
              <p className="font-mono font-bold text-2xl text-slate-800 dark:text-slate-200">
                {counts.unanswered}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3.5">
              <p className="text-xs text-rose-700 dark:text-rose-400">Saved Weak Spots</p>
              <p className="font-mono font-bold text-2xl text-rose-800 dark:text-rose-200">
                {totalMcqs - totalMcqRight}
              </p>
            </div>
          </div>

          {/* Chapter / Section-wise Breakdown */}
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Section & Chapter-Wise Performance
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[460px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Section</th>
                    <th className="py-3 px-4 font-semibold text-right">Marks</th>
                    <th className="py-3 px-4 font-semibold text-right">Objective</th>
                    <th className="py-3 px-4 font-semibold text-right">Subjective</th>
                    <th className="py-3 px-4 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sectionBreakdown.map((sec) => {
                    const secPct =
                      sec.mcqTotal > 0 ? Math.round((sec.mcqCorrect / sec.mcqTotal) * 100) : null;
                    return (
                      <tr key={sec.section}>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {sec.section}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {sec.totalMarks}m
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sec.mcqTotal > 0 ? (
                            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                              {sec.mcqCorrect}/{sec.mcqTotal} ({secPct}%)
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {sec.subjectiveTotal > 0
                            ? `${sec.subjectiveDone}/${sec.subjectiveTotal} noted`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold">
                          {sec.mcqWrong > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">Needs revision</span>
                          ) : sec.mcqTotal > 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400">Strong</span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">Scan to grade</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Full Review + Photo-to-Marks for Subjective Questions */}
        <div className="space-y-4 no-print">
          <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
            Answer Review & Official Marking Scheme
          </h2>
          {paper.questions.map((q) => {
            const isMcq = q.options.length > 0;
            const picked = mcqAnswers[q.qNo];
            const isRight = isMcq && picked === q.correctAnswer;
            return (
              <div
                key={q.qNo}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {q.section} · {q.type} · {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <AskSaarthiButton
                      compact
                      question={q.question}
                      options={q.options}
                      correctAnswer={q.correctAnswer}
                      explanation={q.markingScheme.join(' | ')}
                      subject={paper.subject}
                      chapter={paper.title}
                    />
                    {isMcq && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isRight
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isRight ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" /> {picked ? 'Wrong' : 'Skipped'} · Saved to Weak Spots
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line">
                  <span className="font-mono mr-2 text-indigo-600 dark:text-indigo-400">
                    Q{q.qNo}.
                  </span>
                  {q.question}
                </p>
                {isMcq && picked && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Your answer: <strong>{picked}</strong>
                  </p>
                )}
                {!isMcq && subjectiveNotes[q.qNo] && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 whitespace-pre-line">
                    Your exam note: {subjectiveNotes[q.qNo]}
                  </p>
                )}
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs sm:text-sm">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    Official Answer: {q.correctAnswer}
                  </p>
                  <ul className="mt-1.5 list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                    {q.markingScheme.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>

                {!isMcq && q.marks >= 2 && (
                  <HandwritingGrader
                    question={q.question}
                    marks={q.marks}
                    markingScheme={q.markingScheme}
                    officialAnswer={q.correctAnswer}
                    board={paper.board}
                    subject={paper.subject}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Post-exam sharing, book recommendations & ad slot (ONLY after submission) */}
        <div className="space-y-5 no-print pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              Challenge friends to beat your score of <strong>{totalMcqRight}/{totalMcqs}</strong> ({mcqPct}%) on this paper!
            </p>
            <WhatsAppShareButton
              title={paper.title}
              scoreText={`${totalMcqRight}/${totalMcqs} (${mcqPct}% accuracy)`}
              subtitle="Completed in Real CBT Exam Mode!"
              label="Challenge 3 Friends on WhatsApp to Beat My Score"
            />
          </div>
          <RecommendedBooksCard
            board={paper.board}
            classLevel={paper.classLevel}
            subject={paper.subject}
          />
          <AdSlotBottom />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] pb-24 md:pb-12">
      {/* Sticky Top CBT Timer Bar */}
      <div className="sticky top-14 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit exam mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                REAL EXAM MODE · {paper.board} {paper.year}
              </p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                {paper.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono tabular-nums font-bold text-sm sm:text-base ${timerTone}`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatClock(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Exam</span>
            </button>
          </div>
        </div>
      </div>

      {confirmSubmit && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 no-print">
          <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p>
                Ready to submit? You have answered <strong>{counts.answered}</strong>, marked{' '}
                <strong>{counts.marked}</strong> for review, and left{' '}
                <strong>{counts.unanswered}</strong> unanswered.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Keep Writing
              </button>
              <button
                type="button"
                onClick={() => submitExam('manual')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main CBT Split Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid lg:grid-cols-12 gap-6 items-start no-print">
        {/* Active Question Card */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
              Question <strong className="text-slate-900 dark:text-white">{currentQ.qNo}</strong> of{' '}
              {paper.questions.length} · {currentQ.section} · {currentQ.type}
            </div>
            <span className="font-mono tabular-nums text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
              {currentQ.marks} {currentQ.marks === 1 ? 'mark' : 'marks'}
            </span>
          </div>

          {currentQ.casePassage && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <p className="text-xs font-semibold text-slate-500 mb-1">Case Passage:</p>
              {currentQ.casePassage}
            </div>
          )}

          <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
            {currentQ.question}
          </p>

          {currentQ.options.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              {currentQ.options.map((opt, oi) => {
                const selected = mcqAnswers[currentQ.qNo] === opt;
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => setMcqAnswers((prev) => ({ ...prev, [currentQ.qNo]: opt }))}
                    className={`text-left px-4 py-3.5 min-h-[50px] rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    <span className="font-mono text-xs mr-2 opacity-70">
                      ({String.fromCharCode(97 + oi)})
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Write your answer key points here (or solve on paper & scan photo after submitting)
              </label>
              <textarea
                value={subjectiveNotes[currentQ.qNo] || ''}
                onChange={(e) =>
                  setSubjectiveNotes((prev) => ({ ...prev, [currentQ.qNo]: e.target.value }))
                }
                rows={5}
                placeholder="Type your response notes here to mark this question as Answered (Green)..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {/* Action Controls */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setReviewFlags((prev) => ({ ...prev, [currentQ.qNo]: !prev[currentQ.qNo] }))
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  reviewFlags[currentQ.qNo]
                    ? 'bg-purple-600 border-purple-600 text-white'
                    : 'border-purple-300 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{reviewFlags[currentQ.qNo] ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentQ.options.length > 0) {
                    setMcqAnswers((prev) => {
                      const next = { ...prev };
                      delete next[currentQ.qNo];
                      return next;
                    });
                  } else {
                    setSubjectiveNotes((prev) => ({ ...prev, [currentQ.qNo]: '' }));
                  }
                }}
                className="px-3.5 py-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Clear Response
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-4 py-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={currentIdx >= paper.questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(paper.questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-4 py-2 min-h-[42px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 lg:sticky lg:top-32">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Question Palette
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Answers stay hidden until you submit.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] font-medium">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3.5 h-3.5 rounded bg-emerald-600 shrink-0" />
              <span>Answered ({counts.answered})</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3.5 h-3.5 rounded bg-purple-600 shrink-0" />
              <span>Review ({counts.marked})</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-slate-700 shrink-0" />
              <span>Left ({counts.unanswered})</span>
            </div>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-5 gap-2">
            {paper.questions.map((q, idx) => {
              const marked = Boolean(reviewFlags[q.qNo]);
              const answered = isAnswered(q.qNo, q.options.length > 0);
              const isCurrent = idx === currentIdx;
              let btnCls =
                'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700';
              if (marked) {
                btnCls = 'bg-purple-600 text-white hover:bg-purple-700';
              } else if (answered) {
                btnCls = 'bg-emerald-600 text-white hover:bg-emerald-700';
              }
              return (
                <button
                  key={q.qNo}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`relative h-10 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer ${btnCls} ${
                    isCurrent ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900' : ''
                  }`}
                >
                  {q.qNo}
                  {marked && answered && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-300"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmit(true)}
            className="w-full min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer transition-colors"
          >
            Submit & See Scorecard
          </button>
        </div>
      </div>
    </div>
  );
}
