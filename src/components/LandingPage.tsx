import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Moon,
  Sun,
} from 'lucide-react';
import {
  generateRandomSeed,
  makeSeenChapterKey,
  useProgress,
} from '../context/ProgressContext';
import { DEMO_TOPICS, FAQ_ITEMS } from '../data/curriculum';
import { studyApi } from '../services/api';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import type { AppView, ExamQuestion, GeneratedPaper, MissedQuestion } from '../types/study';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { GuidedTourModal } from './GuidedTourModal';
import { AiMentorBannerCard, HomeToolkitSection } from './HomeToolkitSection';
import { PWAInstallButton } from './PWAInstallButton';
import { ReadinessHeroCard } from './ReadinessHeroCard';
import { SyllabusBadge } from './SyllabusBadge';

const BLUEPRINT_IMG = '/src/assets/images/feature_exam_blueprint_1798575106995.jpg';
const PRACTICE_IMG = '/src/assets/images/feature_rapid_fire_1798575108376.jpg';

interface LandingPageProps {
  isDark: boolean;
  onToggleDark: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onShowToast: (msg: string) => void;
}

export function LandingPage({
  isDark,
  onToggleDark,
  onNavigate,
  onOpenAuth,
  onRecordQuestionAttempt,
  onShowToast,
}: LandingPageProps) {
  const { getSeenQuestions, recordSeenQuestions } = useProgress();
  const { activeSession } = useMasterSyllabus();
  const [selectedTopic, setSelectedTopic] = useState(DEMO_TOPICS[0]);
  const [customParagraph, setCustomParagraph] = useState(DEMO_TOPICS[0].snippet);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoPaper, setDemoPaper] = useState<GeneratedPaper | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [tourOpen, setTourOpen] = useState(false);

  const handleRunDemo = async () => {
    setDemoLoading(true);
    setDemoError(null);
    setSelectedAnswers({});
    setRevealedAnswers({});
    try {
      const chapterKey = makeSeenChapterKey(
        'CBSE',
        selectedTopic.classLevel,
        selectedTopic.subject,
        selectedTopic.chapter
      );
      const result = await studyApi.generateQuestions({
        classLevel: selectedTopic.classLevel,
        board: 'CBSE',
        subject: selectedTopic.subject,
        chapter: selectedTopic.chapter,
        sourceText: customParagraph,
        mode: 'demo',
        seenQuestions: getSeenQuestions(chapterKey),
        randomSeed: generateRandomSeed(),
      });
      if (Array.isArray(result.questions) && result.questions.length > 0) {
        recordSeenQuestions(
          chapterKey,
          result.questions.map((q) => q.question)
        );
      }
      setDemoPaper(result);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to generate questions right now.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handlePickOption = (q: ExamQuestion, optIdx: number) => {
    if (selectedAnswers[q.id] !== undefined) return;
    const isCorrect = optIdx === q.correctIndex;
    setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
    setRevealedAnswers((prev) => ({ ...prev, [q.id]: true }));
    onRecordQuestionAttempt({
      isCorrect,
      missed: isCorrect
        ? undefined
        : {
            id: q.id,
            subject: selectedTopic.subject,
            topic: q.topic || selectedTopic.chapter,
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
      onShowToast('+2 XP · Saved to Weak Spots');
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hero Split with Interactive 10-Second Readiness Quiz above the fold */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 lg:pt-10 lg:pb-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              Classes 6–12 · CBSE, ICSE &amp; Bihar Board (BSEB)
            </p>
            <SyllabusBadge session={activeSession} />
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>👋 New here? Take a 15-second tour</span>
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1
              className="font-display font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.15rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Score 95%+ in 2027 boards — free, fast &amp; daily
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Full 80-mark sample papers, 60-second rapid drills, print-ready revision PDFs,
              handwritten answer grading, and a free 24/7 AI Study Mentor — all built for the{' '}
              {activeSession} syllabus.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open Full Study Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#toolkit"
                className="inline-flex items-center justify-center px-5 py-3 min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Explore All 6 Free Tools
              </a>
              <PWAInstallButton />
            </div>

            <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-x-7 gap-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">18+</strong>{' '}
                80-mark sample papers
              </span>
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">60s</strong>{' '}
                daily rapid drills
              </span>
              <span>
                <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">100% Free</strong>{' '}
                no paywalls
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ReadinessHeroCard
              onNavigate={onNavigate}
              onRecordQuestionAttempt={onRecordQuestionAttempt}
              onShowToast={onShowToast}
            />
          </div>
        </div>

        {/* Subtle Live Social-Proof Ticker directly below Hero */}
        <div
          aria-label="Live student activity"
          className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm font-medium text-amber-950 dark:text-amber-200 text-center"
        >
          <span>
            🔥 <strong>1,420+ students</strong> practicing {activeSession} CBSE &amp; Bihar Board
            papers today
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-amber-400">
            ·
          </span>
          <span className="text-amber-800 dark:text-amber-300">
            Daily non-repeating questions &amp; instant marking schemes
          </span>
        </div>

        {/* Prominent AI Study Mentor Banner Card */}
        <AiMentorBannerCard />

        {/* All-in-One 6-Tool Bento Grid */}
        <div id="toolkit" className="scroll-mt-20 pt-2">
          <HomeToolkitSection onNavigate={onNavigate} onShowToast={onShowToast} />
        </div>
      </section>

      {/* Live Interactive Demo */}
      <section
        id="live-demo"
        className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
              No login required
            </p>
            <h2
              className="mt-2 font-display font-bold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Try 3 genuine exam questions right now
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              Pick a quick topic or paste one paragraph from your textbook. Our blueprint engine
              writes 1 MCQ, 1 Assertion-Reasoning question, and 1 Short Answer with step-by-step
              marking schemes.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 sm:p-7">
            <div className="flex flex-wrap gap-2">
              {DEMO_TOPICS.map((t) => {
                const active = selectedTopic.label === t.label;
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => {
                      setSelectedTopic(t);
                      setCustomParagraph(t.snippet);
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <label className="block mt-5 text-xs font-medium text-slate-600 dark:text-slate-400">
              Paste a textbook paragraph (or edit the sample below)
            </label>
            <textarea
              value={customParagraph}
              onChange={(e) => setCustomParagraph(e.target.value)}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Paste any paragraph from your science, math, history, or English chapter..."
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedTopic.classLevel} · {selectedTopic.subject} · CBSE Blueprint
                </p>
                <SyllabusBadge session={activeSession} />
              </div>
              <button
                type="button"
                disabled={demoLoading || !customParagraph.trim()}
                onClick={handleRunDemo}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{demoLoading ? 'Generating Blueprint...' : 'Generate 3 Exam Questions'}</span>
              </button>
            </div>

            {demoError && (
              <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">{demoError}</p>
            )}

            {demoPaper && (
              <div className="mt-8 space-y-5 pt-6 border-t border-slate-200 dark:border-slate-800">
                {demoPaper.questions.map((q, idx) => {
                  const chosen = selectedAnswers[q.id];
                  const isRevealed = Boolean(revealedAnswers[q.id]);
                  const hasMcq = q.options && q.options.length > 0;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          Q{idx + 1} · {q.type} · {q.difficulty}
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                          {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
                        {q.question}
                      </p>

                      {hasMcq && (
                        <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
                          {q.options.map((opt, optIdx) => {
                            const isPicked = chosen === optIdx;
                            const isRight = q.correctIndex === optIdx;
                            let cls =
                              'border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-800 dark:text-slate-200';
                            if (chosen !== undefined) {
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
                                key={optIdx}
                                type="button"
                                onClick={() => handlePickOption(q, optIdx)}
                                className={`text-left px-3.5 py-2.5 min-h-[44px] rounded-lg border text-sm transition-colors cursor-pointer ${cls}`}
                              >
                                <span className="font-mono text-xs mr-2 opacity-70">
                                  ({String.fromCharCode(97 + optIdx)})
                                </span>
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {!hasMcq && !isRevealed && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedAnswers((prev) => ({ ...prev, [q.id]: true }))
                          }
                          className="mt-4 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          Show Marking-Scheme Answer
                        </button>
                      )}

                      {isRevealed && (
                        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 text-sm">
                          <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Model Answer
                          </p>
                          <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                            {q.answer}
                          </p>
                          {q.markingScheme.length > 0 && (
                            <ul className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-slate-400 list-disc list-inside">
                              {q.markingScheme.map((m, i) => (
                                <li key={i}>{m}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Visual Feature Spotlights */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="max-w-2xl">
          <h2
            className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            Built to replace cramming with focused revision
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">
            Every workflow stays fast on phones during bus rides and expansive on laptops during
            exam week.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-2 gap-8 items-stretch">
          <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
              {!imgFailed.bp ? (
                <img
                  src={BLUEPRINT_IMG}
                  alt="Structured exam paper sheets with geometric diagrams and indigo pen"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, bp: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-indigo-50 dark:bg-slate-800" />
              )}
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Blueprint Engine · Smart Cheat Sheets
              </p>
              <h3 className="mt-2 font-display font-bold text-2xl text-slate-900 dark:text-white">
                Questions shaped like the real board paper
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                Upload PDFs or note photos, pick your class and board, and receive balanced MCQs,
                Assertion-Reasoning, Case-Study passages, and step-by-step marking schemes.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="mt-6 self-start inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <span>Open Question Generator</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
              {!imgFailed.rf ? (
                <img
                  src={PRACTICE_IMG}
                  alt="Indigo and amber study timer beside stacked active recall flashcards"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, rf: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-amber-50 dark:bg-slate-800" />
              )}
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col">
              <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Rapid Fire · Flashcards · Pomodoro XP
              </p>
              <h3 className="mt-2 font-display font-bold text-2xl text-slate-900 dark:text-white">
                Revision that actually feels rewarding
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                Beat the 60-second clock with combo multipliers, flip active-recall flashcards, earn
                XP and daily streaks, and complete 25-minute focus sprints with badge unlocks.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('practice')}
                className="mt-6 self-start inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <span>Start Practice Mode</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 100% Free Features Table */}
      <section
        id="pricing"
        className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                100% Free for All Students
              </p>
              <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white">
                Every exam tool unlocked. Zero paywalls.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <span>Start Studying Free</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950">
            <table className="w-full text-left border-collapse min-w-[460px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-sm">
                  <th className="py-4 px-6 font-semibold text-slate-700 dark:text-slate-300">
                    Feature
                  </th>
                  <th className="py-4 px-6 font-semibold text-emerald-600 dark:text-emerald-400">
                    Included Free
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-sm">
                {[
                  ['Board Examiner Handwritten Answer Grader', 'Unlimited scans'],
                  ['Top 30 Most Likely 2026-27 Exam Questions', true],
                  ['Adaptive Exam Trainer (Auto Level-Up + NCERT Hints)', true],
                  ['AI Exam Question & Cheat Sheet Generations', 'Unlimited daily'],
                  ['Syllabus-Locked 60-Second Rapid Fire & Flashcards', true],
                  ['Sample Paper Hub & Real CBT Exam Simulator', true],
                  ['AI Study Vault (Unlimited Folders & Search)', true],
                  ['Full-Length 40 & 80-Mark Printable Mock Papers', true],
                  ['Personal AI Weak-Area Coach (Daily 5-Min Drills)', true],
                ].map(([label, included]) => (
                  <tr key={String(label)}>
                    <td className="py-4 px-6 font-medium text-slate-800 dark:text-slate-200">
                      {label}
                    </td>
                    <td className="py-4 px-6 font-medium text-slate-900 dark:text-white">
                      {typeof included === 'boolean' ? (
                        <Check className="w-4 h-4 text-emerald-500" aria-label="Included" />
                      ) : (
                        included
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SEO FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <h2 className="font-display font-bold text-3xl tracking-tight text-slate-900 dark:text-white">
          Frequently asked questions
        </h2>
        <div className="mt-8 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer min-h-[56px]"
                >
                  <span className="font-semibold text-base text-slate-900 dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display font-bold text-base text-slate-900 dark:text-white">
              Student Partner
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              AI study companion for Classes 6–12 · CBSE, ICSE & State Boards
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('syllabus-updater')}
              className="text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
            >
              Syllabus Admin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Open App
            </button>
          </div>
        </div>
      </footer>
      <GuidedTourModal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
