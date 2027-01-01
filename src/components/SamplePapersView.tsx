import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Printer,
  X,
  XCircle,
} from 'lucide-react';
import {
  OFFICIAL_BOARDS,
  OFFICIAL_CLASSES,
  OFFICIAL_PAPERS,
  OFFICIAL_SUBJECTS,
  type OfficialPaper,
  type OfficialQuestion,
} from '../data/officialPapers';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import type { MissedQuestion, QuestionType, StudentProfile, VaultItem } from '../types/study';
import {
  getDailyRotationContext,
  seededShuffle,
  smoothScrollToElement,
} from '../utils/academicEngine';
import { AdSlotBottom, AdSlotMid, AdSlotTop } from './AdSlotBanner';
import { AskSaarthiButton } from './AskSaarthiButton';
import { CBTExamSimulator } from './CBTExamSimulator';
import { HandwritingGrader } from './HandwritingGrader';
import { PrintableBoardPaper } from './PrintableBoardPaper';
import { RecommendedBooksCard } from './RecommendedBooksCard';
import { RewardedUnlockCard } from './RewardedUnlockCard';
import { SyllabusBadge } from './SyllabusBadge';
import { Top30QuestionsPanel } from './Top30QuestionsPanel';
import { WhatsAppShareButton } from './WhatsAppShareButton';

interface SamplePapersViewProps {
  profile: StudentProfile;
  onConsumeFreeScan: () => void;
  onSaveToVault: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onShowToast: (msg: string) => void;
}

function mapToVaultQuestionType(t: OfficialQuestion['type']): QuestionType {
  switch (t) {
    case 'MCQ':
      return 'MCQ';
    case 'Assertion-Reason':
      return 'Assertion-Reasoning';
    case 'Case-Based':
      return 'Case-Study';
    case 'LA':
      return 'Long Answer';
    case 'VSA':
    case 'SA':
    default:
      return 'Short Answer';
  }
}

export function SamplePapersView({
  profile,
  onConsumeFreeScan,
  onSaveToVault,
  onRecordQuestionAttempt,
  onShowToast,
}: SamplePapersViewProps) {
  const [viewMode, setViewMode] = useState<'papers' | 'top30' | 'syllabus'>('papers');

  // Official papers filter state
  const [boardFilter, setBoardFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [pendingPaper, setPendingPaper] = useState<OfficialPaper | null>(null);
  const [activePaper, setActivePaper] = useState<OfficialPaper | null>(null);
  const [paperMode, setPaperMode] = useState<'study' | 'exam'>('study');
  const [showAnswers, setShowAnswers] = useState<Record<number, boolean>>({});
  const [pickedOptions, setPickedOptions] = useState<Record<number, string>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  // Master syllabus (2026-27 + live overrides from /syllabus-updater)
  const {
    syllabus,
    boards: syllabusBoards,
    activeSession,
    getSubjectEntry,
  } = useMasterSyllabus();

  const [sylBoard, setSylBoard] = useState<string>(syllabusBoards[0] || 'CBSE');
  const availableClasses = useMemo(
    () => syllabus.filter((s) => s.board === sylBoard).map((s) => s.classLevel),
    [syllabus, sylBoard]
  );
  const [sylClass, setSylClass] = useState<string>('Class 10');
  const activeSyllabus = useMemo(
    () =>
      syllabus.find((s) => s.board === sylBoard && s.classLevel === sylClass) ||
      syllabus.find((s) => s.board === sylBoard) ||
      syllabus[0],
    [syllabus, sylBoard, sylClass]
  );
  const [sylSubject, setSylSubject] = useState<string>(
    activeSyllabus?.subjects[0]?.subject || 'Science'
  );
  const activeSubjectBlueprint = useMemo(
    () =>
      (activeSyllabus
        ? getSubjectEntry(activeSyllabus.board, activeSyllabus.classLevel, sylSubject)
        : undefined) || activeSyllabus?.subjects[0],
    [activeSyllabus, getSubjectEntry, sylSubject]
  );

  const boards = useMemo(() => ['All', ...OFFICIAL_BOARDS], []);
  const classes = useMemo(() => ['All', ...OFFICIAL_CLASSES], []);
  const subjects = useMemo(() => ['All', ...OFFICIAL_SUBJECTS], []);

  const dailyCtx = useMemo(() => getDailyRotationContext(), []);

  const filtered = useMemo(() => {
    const matches = OFFICIAL_PAPERS.filter((p) => {
      if (boardFilter !== 'All' && p.board !== boardFilter) return false;
      if (classFilter !== 'All' && p.classLevel !== classFilter) return false;
      if (subjectFilter !== 'All' && p.subject !== subjectFilter) return false;
      return true;
    });
    return seededShuffle(matches, `papers-${dailyCtx.seed}`);
  }, [boardFilter, classFilter, subjectFilter, dailyCtx.seed]);

  const handleOpenPaper = (paper: OfficialPaper) => {
    setPendingPaper(paper);
  };

  const launchPaper = (paper: OfficialPaper, mode: 'study' | 'exam') => {
    setPendingPaper(null);
    // Shuffle MCQ options / question presentation order daily inside Study Mode
    const rotatedQuestions =
      mode === 'study'
        ? seededShuffle(
            paper.questions.map((q) =>
              q.options.length > 0
                ? { ...q, options: seededShuffle(q.options, `${dailyCtx.seed}-${paper.id}-${q.qNo}`) }
                : q
            ),
            `${dailyCtx.seed}-${paper.id}`
          ).map((q, idx) => ({ ...q, qNo: idx + 1 }))
        : paper.questions;
    setActivePaper({ ...paper, questions: rotatedQuestions });
    setPaperMode(mode);
    setShowAnswers({});
    setPickedOptions({});
    setShowAllAnswers(false);
    onShowToast('Questions Ready! Scroll down to solve & earn XP');
    smoothScrollToElement('paper-questions-start', 120);
  };

  if (activePaper && paperMode === 'exam') {
    return (
      <CBTExamSimulator
        paper={activePaper}
        onExit={() => {
          setActivePaper(null);
          setPaperMode('study');
        }}
        onRecordQuestionAttempt={onRecordQuestionAttempt}
        onShowToast={onShowToast}
      />
    );
  }

  if (activePaper) {
    const generalInstructions = [
      `This paper is structured strictly per the ${activePaper.board} ${activePaper.year} blueprint (${activePaper.blueprintSummary}).`,
      `All ${activePaper.questions.length} questions carry marks as indicated against each question.`,
      'Use a clean notebook sheet for 2-, 3-, 4-, and 5-mark subjective answers and check them with Photo-to-Marks.',
    ];
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 no-print">
          <button
            type="button"
            onClick={() => {
              setActivePaper(null);
              setShowAllAnswers(false);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Hub</span>
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onSaveToVault({
                  kind: 'paper',
                  title: activePaper.title,
                  subject: activePaper.subject,
                  chapter: `${activePaper.year} Official Blueprint`,
                  classLevel: activePaper.classLevel,
                  paper: {
                    title: activePaper.title,
                    durationMinutes: activePaper.durationMinutes,
                    totalMarks: activePaper.totalMarks,
                    generalInstructions: [
                      `${activePaper.board} ${activePaper.year} · ${activePaper.blueprintSummary}`,
                    ],
                    questions: activePaper.questions.map((q) => ({
                      id: `${activePaper.id}-q${q.qNo}`,
                      section: q.section,
                      type: mapToVaultQuestionType(q.type),
                      marks: q.marks,
                      difficulty: 'Moderate',
                      topic: activePaper.subject,
                      casePassage: q.casePassage,
                      question: q.question,
                      options: q.options,
                      correctIndex: q.options.indexOf(q.correctAnswer),
                      answer: q.correctAnswer,
                      markingScheme: q.markingScheme,
                    })),
                  },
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
              {showAllAnswers ? 'Hide Marking Scheme' : 'Show Full Marking Scheme'}
            </button>
            <button
              type="button"
              onClick={() => launchPaper(activePaper, 'exam')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span>Real Exam Mode</span>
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

        {/* Dedicated Official Print Layout */}
        <PrintableBoardPaper
          board={activePaper.board}
          classLevel={activePaper.classLevel}
          subject={activePaper.subject}
          title={activePaper.title}
          year={activePaper.year}
          totalMarks={activePaper.totalMarks}
          durationMinutes={activePaper.durationMinutes}
          generalInstructions={generalInstructions}
          questions={activePaper.questions}
        />

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 no-print">
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {activePaper.board} · {activePaper.classLevel} · {activePaper.subject} · Session{' '}
            {activePaper.year}
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {activePaper.title}
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Total Marks: {activePaper.totalMarks} · Duration: {activePaper.durationMinutes} min ·{' '}
            {activePaper.questions.length} Questions
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {activePaper.blueprintSummary}
          </p>

          <div id="paper-questions-start" className="scroll-mt-20 mt-6 divide-y divide-slate-200 dark:divide-slate-800">
            {activePaper.questions.map((q) => {
              const chosen = pickedOptions[q.qNo];
              const revealed = showAllAnswers || Boolean(showAnswers[q.qNo]) || chosen !== undefined;
              return (
                <div key={q.qNo} className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {q.section} · {q.type}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <AskSaarthiButton
                        compact
                        question={q.question}
                        options={q.options}
                        correctAnswer={q.correctAnswer}
                        explanation={q.markingScheme.join(' | ')}
                        subject={activePaper.subject}
                        chapter={activePaper.title}
                      />
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>
                  </div>
                  {q.casePassage && (
                    <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      <p className="text-xs font-semibold text-slate-500 mb-1">
                        Case / Source Passage:
                      </p>
                      {q.casePassage}
                    </div>
                  )}
                  <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
                    <span className="font-mono mr-2 text-indigo-600 dark:text-indigo-400">
                      Q{q.qNo}.
                    </span>
                    {q.question}
                  </p>
                  {q.options.length > 0 && (
                    <div className="mt-3 grid sm:grid-cols-2 gap-2.5 text-sm">
                      {q.options.map((opt, oi) => {
                        const isRight = opt === q.correctAnswer;
                        const isPicked = chosen === opt;
                        let cls =
                          'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400';
                        if (chosen !== undefined || showAllAnswers) {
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
                            onClick={() => {
                              if (chosen !== undefined) return;
                              setPickedOptions((prev) => ({ ...prev, [q.qNo]: opt }));
                              setShowAnswers((prev) => ({ ...prev, [q.qNo]: true }));
                              onRecordQuestionAttempt({
                                isCorrect: isRight,
                                missed: isRight
                                  ? undefined
                                  : {
                                      id: `${activePaper.id}-q${q.qNo}`,
                                      subject: activePaper.subject,
                                      topic: activePaper.title,
                                      question: q.question,
                                      correctAnswer: q.correctAnswer,
                                      options: q.options,
                                      correctIndex: q.options.indexOf(q.correctAnswer),
                                      explanation: q.markingScheme.join(' '),
                                    },
                              });
                              onShowToast(
                                isRight
                                  ? 'Correct! +10 XP'
                                  : '+2 XP · Saved to Weak Spots'
                              );
                            }}
                            className={`text-left px-3.5 py-2.5 min-h-[42px] rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                          >
                            <span>
                              <span className="font-mono text-xs mr-2 opacity-70">
                                ({String.fromCharCode(97 + oi)})
                              </span>
                              {opt}
                            </span>
                            {(chosen !== undefined || showAllAnswers) && isRight && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                            {chosen !== undefined && isPicked && !isRight && (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!revealed && (
                    <button
                      type="button"
                      onClick={() => setShowAnswers((s) => ({ ...s, [q.qNo]: true }))}
                      className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer no-print"
                    >
                      Show Marking Scheme
                    </button>
                  )}

                  {revealed && (
                    <div className="mt-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-sm">
                      <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Official Answer & Marking Scheme
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                        {q.correctAnswer}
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

                  {q.options.length === 0 && q.marks >= 2 && (
                    <HandwritingGrader
                      question={q.question}
                      marks={q.marks}
                      markingScheme={q.markingScheme}
                      officialAnswer={q.correctAnswer}
                      board={activePaper.board}
                      subject={activePaper.subject}
                      onConsumeFreeScan={onConsumeFreeScan}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 space-y-5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              Practicing with classmates? Share this full 80-mark paper with your school group.
            </p>
            <WhatsAppShareButton
              title={activePaper.title}
              subtitle={`${activePaper.board} ${activePaper.classLevel} ${activePaper.subject} · ${activePaper.totalMarks} Marks / ${activePaper.questions.length} Qs`}
            />
          </div>
          <RecommendedBooksCard
            board={activePaper.board}
            classLevel={activePaper.classLevel}
            subject={activePaper.subject}
          />
          <AdSlotBottom />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
              Sample Paper Hub ({activeSession})
            </h1>
            <SyllabusBadge
              session={activeSubjectBlueprint?.session || activeSession}
              isCustom={Boolean(activeSubjectBlueprint?.isCustom)}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {OFFICIAL_PAPERS.length} complete 80-mark / 39-question board sample papers plus
            official {activeSession} chapter syllabi for Classes 6–12 across CBSE, ICSE & Bihar
            Board (BSEB).
          </p>
        </div>

        <div className="flex max-w-full overflow-x-auto whitespace-nowrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setViewMode('papers')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
              viewMode === 'papers'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Official Papers ({OFFICIAL_PAPERS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('top30')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
              viewMode === 'top30'
                ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Top 30 Likely</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('syllabus')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
              viewMode === 'syllabus'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{activeSession} Syllabus & Blueprints</span>
          </button>
        </div>
      </div>

      <AdSlotTop />

      {viewMode === 'papers' && (
        <RewardedUnlockCard
          rewardId="extra_mock_2"
          title="Bonus Topper Paper & Extra 80-Mark Mock #2"
          description={`Unlock an extra shuffled 80-mark / 39-Q ${activeSession} topper paper rotated with today's lens (${dailyCtx.lensTitle}).`}
          unlockedLabel="Launch Bonus Mock #2"
          onUnlockedAction={() => {
            const pick = filtered[1] || filtered[0] || OFFICIAL_PAPERS[0];
            if (pick) launchPaper(pick, 'study');
          }}
          onShowToast={onShowToast}
        />
      )}

      {viewMode === 'top30' ? (
        <Top30QuestionsPanel
          profile={profile}
          onConsumeFreeScan={onConsumeFreeScan}
          onRecordQuestionAttempt={onRecordQuestionAttempt}
          onSaveToVault={onSaveToVault}
          onShowToast={onShowToast}
        />
      ) : viewMode === 'papers' ? (
        <>
          <div className="flex flex-wrap gap-3 items-center">
            <select
              aria-label="Filter by board"
              value={boardFilter}
              onChange={(e) => setBoardFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              {boards.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Boards' : b}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Classes' : c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Subjects' : s}
                </option>
              ))}
            </select>

            {(boardFilter !== 'All' || classFilter !== 'All' || subjectFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setBoardFilter('All');
                  setClassFilter('All');
                  setSubjectFilter('All');
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}

            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums ml-auto">
              {filtered.length} paper{filtered.length === 1 ? '' : 's'}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No sample papers match those filters. Try resetting a filter above.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((paper) => (
                <button
                  key={paper.id}
                  type="button"
                  onClick={() => handleOpenPaper(paper)}
                  className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 p-6 flex flex-col transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {paper.board} · {paper.classLevel} · {paper.subject} · {paper.year}
                  </p>
                  <h2 className="mt-2 font-display font-bold text-lg text-slate-900 dark:text-white leading-snug">
                    {paper.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                    {paper.blueprintSummary}
                  </p>
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    <span>
                      {paper.questions.length} Qs · {paper.totalMarks}m · {paper.durationMinutes} min
                    </span>
                    <span className="font-sans font-semibold text-indigo-600 dark:text-indigo-400">
                      Open Paper
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          <AdSlotMid />
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3 items-center">
            <select
              aria-label="Syllabus board"
              value={sylBoard}
              onChange={(e) => {
                const nextBoard = e.target.value;
                setSylBoard(nextBoard);
                const nextClasses = syllabus
                  .filter((s) => s.board === nextBoard)
                  .map((s) => s.classLevel);
                const nextClass = nextClasses.includes('Class 10') ? 'Class 10' : nextClasses[0];
                setSylClass(nextClass);
                const entry = syllabus.find(
                  (s) => s.board === nextBoard && s.classLevel === nextClass
                );
                if (entry?.subjects[0]) setSylSubject(entry.subjects[0].subject);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              {syllabusBoards.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Syllabus class"
              value={activeSyllabus?.classLevel || sylClass}
              onChange={(e) => {
                const nextClass = e.target.value;
                setSylClass(nextClass);
                const entry = syllabus.find(
                  (s) => s.board === sylBoard && s.classLevel === nextClass
                );
                if (entry?.subjects[0]) setSylSubject(entry.subjects[0].subject);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="flex max-w-full overflow-x-auto whitespace-nowrap gap-1.5">
              {activeSyllabus?.subjects.map((sub) => (
                <button
                  key={sub.subject}
                  type="button"
                  onClick={() => setSylSubject(sub.subject)}
                  className={`shrink-0 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[38px] ${
                    activeSubjectBlueprint?.subject === sub.subject
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {sub.subject}
                </button>
              ))}
            </div>
          </div>

          {activeSubjectBlueprint && activeSyllabus && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {activeSyllabus.board} · {activeSyllabus.classLevel} · Session{' '}
                      {activeSubjectBlueprint.session || activeSession}
                    </p>
                    <SyllabusBadge
                      session={activeSubjectBlueprint.session || activeSession}
                      isCustom={Boolean(activeSubjectBlueprint.isCustom)}
                    />
                  </div>
                  <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                    {activeSubjectBlueprint.subject} Official Blueprint
                  </h2>
                  {activeSubjectBlueprint.bookTitle && (
                    <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Prescribed Book: {activeSubjectBlueprint.bookTitle}
                    </p>
                  )}
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    {activeSubjectBlueprint.patternSummary}
                  </p>
                  <p className="mt-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Theory: {activeSubjectBlueprint.totalMarks} marks · Internal/Practical:{' '}
                    {activeSubjectBlueprint.internalMarks} marks · Duration:{' '}
                    {activeSubjectBlueprint.durationMinutes} min · Competency:{' '}
                    {activeSubjectBlueprint.competencyRatio}
                  </p>
                  {activeSubjectBlueprint.levels && activeSubjectBlueprint.levels.length > 0 && (
                    <p className="mt-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      Tracks Supported: {activeSubjectBlueprint.levels.join(' & ')}
                    </p>
                  )}
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[460px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                        <th className="py-3 px-4 font-semibold">Section</th>
                        <th className="py-3 px-4 font-semibold">Question Format</th>
                        <th className="py-3 px-4 font-semibold text-right">Qty</th>
                        <th className="py-3 px-4 font-semibold text-right">Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeSubjectBlueprint.sections.map((sec) => (
                        <tr key={sec.section}>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {sec.section}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {sec.questionType}
                            {sec.notes && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{sec.notes}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                            {sec.count} × {sec.marksEach}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-indigo-600 dark:text-indigo-400">
                            {sec.totalMarks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activeSubjectBlueprint.deletedTopics.length > 0 && (
                  <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-4">
                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                      Excluded / Deleted Topics (Blocked in AI Generation)
                    </p>
                    <p className="mt-1.5 text-xs text-rose-700/90 dark:text-rose-300/85 leading-relaxed">
                      {activeSubjectBlueprint.deletedTopics.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {activeSubjectBlueprint.session || activeSession} Chapters (
                    {activeSubjectBlueprint.chapters.length})
                  </h3>
                  {activeSubjectBlueprint.isCustom && (
                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      Custom Update
                    </span>
                  )}
                </div>
                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {activeSubjectBlueprint.chapters.map((ch, idx) => (
                    <li key={ch} className="py-2.5 flex items-start gap-3">
                      <span className="font-mono text-xs text-slate-400 mt-0.5 shrink-0 w-5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">{ch}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Study Mode vs Real Exam Mode Picker Modal */}
      {pendingPaper && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose paper mode"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm no-print"
        >
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {pendingPaper.board} · {pendingPaper.classLevel} · {pendingPaper.subject} ·{' '}
                  {pendingPaper.year}
                </p>
                <h2 className="mt-1 font-display font-bold text-xl text-slate-900 dark:text-white leading-snug">
                  {pendingPaper.title}
                </h2>
                <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                  {pendingPaper.questions.length} Questions · {pendingPaper.totalMarks} Marks ·{' '}
                  {pendingPaper.durationMinutes} Minutes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingPaper(null)}
                aria-label="Close mode selector"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => launchPaper(pendingPaper, 'study')}
                className="w-full text-left rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-950 p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Study Mode (Instant Marking Scheme)
                  </span>
                  <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Reveal answers anytime, check handwritten answers with AI camera grading, and
                  download a printable board PDF.
                </p>
              </button>

              <button
                type="button"
                onClick={() => launchPaper(pendingPaper, 'exam')}
                className="w-full text-left rounded-2xl border border-indigo-300 dark:border-indigo-800 hover:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base text-indigo-900 dark:text-indigo-200">
                    Real Exam Mode ({pendingPaper.durationMinutes}-Min Countdown Timer)
                  </span>
                  <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                </div>
                <p className="mt-1 text-xs sm:text-sm text-indigo-800/80 dark:text-indigo-300/80">
                  Full CBT exam simulator with Question Palette (Answered / Review / Unanswered),
                  hidden answers until submission, auto-submit at 00:00, and scorecard saved to Weak
                  Spots.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      <AdSlotBottom />
    </div>
  );
}
