import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_PAPERS } from '../data/officialPapers';
import { useProgress } from '../context/ProgressContext';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import type { AppView, MissedQuestion } from '../types/study';
import {
  getDailyRotationContext,
  getExamCountdown,
} from '../utils/academicEngine';
import { AskSaarthiButton } from './AskSaarthiButton';

const HERO_CLASSES = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const HERO_BOARDS = ['CBSE', 'ICSE', 'Bihar Board'];

interface ReadinessHeroCardProps {
  onNavigate: (view: AppView) => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onShowToast: (msg: string) => void;
}

export function ReadinessHeroCard({
  onNavigate,
  onRecordQuestionAttempt,
  onShowToast,
}: ReadinessHeroCardProps) {
  const { recordBonusXp } = useProgress();
  const countdown = useMemo(() => getExamCountdown(), []);
  const dailyCtx = useMemo(() => getDailyRotationContext(), []);

  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedBoard, setSelectedBoard] = useState('CBSE');
  const [attemptOffset, setAttemptOffset] = useState(0);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [awardedKeys, setAwardedKeys] = useState<Record<string, boolean>>({});

  const activeQuestion = useMemo(() => {
    const boardToken = selectedBoard.toLowerCase().split(' ')[0];
    const exactPapers = OFFICIAL_PAPERS.filter(
      (p) =>
        p.classLevel === selectedClass &&
        p.board.toLowerCase().includes(boardToken)
    );
    const classPapers = OFFICIAL_PAPERS.filter(
      (p) => p.classLevel === selectedClass
    );
    const poolPapers =
      exactPapers.length > 0
        ? exactPapers
        : classPapers.length > 0
          ? classPapers
          : OFFICIAL_PAPERS;

    const mcqs = poolPapers.flatMap((p) =>
      p.questions
        .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
        .map((q) => ({ paper: p, q }))
    );
    if (mcqs.length === 0) return null;
    const idx =
      (dailyCtx.dayOfYear +
        selectedClass.length * 5 +
        selectedBoard.length * 3 +
        attemptOffset) %
      mcqs.length;
    return mcqs[idx];
  }, [attemptOffset, dailyCtx.dayOfYear, selectedBoard, selectedClass]);

  const questionKey = activeQuestion
    ? `${activeQuestion.paper.id}-${activeQuestion.q.qNo}`
    : '';

  const handleSelectClass = (cls: string) => {
    setSelectedClass(cls);
    setPickedOption(null);
  };

  const handleSelectBoard = (brd: string) => {
    setSelectedBoard(brd);
    setPickedOption(null);
  };

  const handlePick = (opt: string) => {
    if (!activeQuestion || pickedOption !== null) return;
    setPickedOption(opt);
    const isCorrect = opt === activeQuestion.q.correctAnswer;
    const alreadyAwarded = Boolean(awardedKeys[questionKey]);

    if (!alreadyAwarded) {
      setAwardedKeys((prev) => ({ ...prev, [questionKey]: true }));
      if (isCorrect) {
        recordBonusXp(20);
        fireCelebrationConfetti();
        onShowToast('Awesome! +20 XP unlocked — keep your streak going!');
      } else {
        onRecordQuestionAttempt({
          isCorrect: false,
          missed: {
            id: `hero-${questionKey}`,
            subject: activeQuestion.paper.subject,
            topic: activeQuestion.paper.title,
            question: activeQuestion.q.question,
            correctAnswer: activeQuestion.q.correctAnswer,
            options: activeQuestion.q.options,
            correctIndex: activeQuestion.q.options.indexOf(
              activeQuestion.q.correctAnswer
            ),
            explanation: activeQuestion.q.markingScheme.join(' '),
          },
        });
        onShowToast('+2 XP · Review the answer & continue practice!');
      }
    }
  };

  const isCorrect =
    activeQuestion && pickedOption !== null
      ? pickedOption === activeQuestion.q.correctAnswer
      : false;

  return (
    <div className="rounded-3xl border border-indigo-200 dark:border-indigo-800/80 bg-white dark:bg-slate-900 shadow-xl shadow-indigo-950/10 p-5 sm:p-6 flex flex-col gap-4 h-full justify-between">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Live {countdown.examYear} Readiness Check · +20 XP</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
            10-Sec Quiz
          </span>
        </div>

        <h2 className="font-display font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug">
          Test Your {countdown.examYear} Exam Readiness in 10 Seconds
        </h2>

        {/* Class (6-12) Selector */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            1. Pick your Class:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {HERO_CLASSES.map((cls) => {
              const active = selectedClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => handleSelectClass(cls)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {cls.replace('Class ', '')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Board Selector */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            2. Pick your Board:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {HERO_BOARDS.map((brd) => {
              const active = selectedBoard === brd;
              return (
                <button
                  key={brd}
                  type="button"
                  onClick={() => handleSelectBoard(brd)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                    active
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {brd}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Question */}
      {activeQuestion && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {activeQuestion.paper.board} · {activeQuestion.paper.classLevel} ·{' '}
            {activeQuestion.paper.subject} · High-Weightage MCQ
          </p>

          <p className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-relaxed">
            {activeQuestion.q.question}
          </p>

          <div className="grid sm:grid-cols-2 gap-2">
            {activeQuestion.q.options.map((opt, idx) => {
              const chosen = pickedOption === opt;
              const right = opt === activeQuestion.q.correctAnswer;
              let cls =
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-indigo-500';
              if (pickedOption !== null) {
                if (right) {
                  cls =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold';
                } else if (chosen) {
                  cls =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                } else {
                  cls =
                    'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400';
                }
              }
              return (
                <button
                  key={`${questionKey}-${idx}`}
                  type="button"
                  onClick={() => handlePick(opt)}
                  className={`text-left px-3 py-2.5 min-h-[42px] rounded-xl border text-xs sm:text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                >
                  <span>
                    <span className="font-mono text-[11px] mr-1.5 opacity-70">
                      ({String.fromCharCode(65 + idx)})
                    </span>
                    {opt}
                  </span>
                  {pickedOption !== null && right && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {pickedOption !== null && chosen && !right && (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {pickedOption !== null && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 text-xs sm:text-[13px] ${
                isCorrect
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/80 dark:bg-emerald-950/30'
                  : 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`font-bold ${
                    isCorrect
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-amber-900 dark:text-amber-300'
                  }`}
                >
                  {isCorrect
                    ? '🎉 Correct! +20 XP Unlocked!'
                    : `Answer: ${activeQuestion.q.correctAnswer} (+2 XP · Saved to Weak Spots)`}
                </p>
                <AskSaarthiButton
                  compact
                  question={activeQuestion.q.question}
                  options={activeQuestion.q.options}
                  correctAnswer={activeQuestion.q.correctAnswer}
                  explanation={activeQuestion.q.markingScheme.join(' | ')}
                  subject={activeQuestion.paper.subject}
                  chapter={activeQuestion.paper.title}
                />
              </div>
              {activeQuestion.q.markingScheme[0] && (
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeQuestion.q.markingScheme[0]}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('practice')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <span>Continue Full Practice Set</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttemptOffset((n) => n + 1);
                    setPickedOption(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try Another</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
