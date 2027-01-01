import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Trash2,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  generateRandomSeed,
  makeSeenChapterKey,
  useProgress,
} from '../context/ProgressContext';
import { RAPID_FIRE_BANK, STARTER_FLASHCARDS } from '../data/curriculum';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import { studyApi } from '../services/api';
import type {
  AdaptiveDifficulty,
  AdaptiveQuestion,
  ExamQuestion,
  Flashcard,
  GeneratedPaper,
  MissedQuestion,
  RapidFireApiQuestion,
  StudentProfile,
  WeakDrill,
} from '../types/study';
import {
  getDailyRotationContext,
  seededShuffle,
  smoothScrollToElement,
} from '../utils/academicEngine';
import { AdSlotBottom, AdSlotHeader } from './AdSlotBanner';
import { AskSaarthiButton } from './AskSaarthiButton';
import { GuidedStepBar } from './GuidedStepBar';
import { RecommendedBooksCard } from './RecommendedBooksCard';
import { SyllabusBadge } from './SyllabusBadge';
import { WhatsAppShareButton } from './WhatsAppShareButton';

interface PracticeViewProps {
  initialTab: 'rapid' | 'adaptive' | 'drills' | 'flashcards' | 'coach';
  profile: StudentProfile;
  missedQuestions: MissedQuestion[];
  onRecordQuestionAttempt: (opts: {
    isCorrect: boolean;
    missed?: Omit<MissedQuestion, 'missedAt' | 'attempts'>;
  }) => void;
  onRecordRapidFireScore: (score: number) => void;
  onClearMissed: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export function PracticeView({
  initialTab,
  profile,
  missedQuestions,
  onRecordQuestionAttempt,
  onRecordRapidFireScore,
  onClearMissed,
  onShowToast,
}: PracticeViewProps) {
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
  const [tab, setTab] = useState<'rapid' | 'adaptive' | 'drills' | 'flashcards' | 'coach'>(
    initialTab
  );

  // Dynamic syllabus selector state (shared across Rapid Fire, Topic Drills & Flashcards)
  const [selBoard, setSelBoard] = useState(() => normalizeBoard(profile.board));
  const [selClass, setSelClass] = useState(profile.classLevel);
  const subjects = useMemo(() => getSubjects(selBoard, selClass), [getSubjects, selBoard, selClass]);
  const [selSubject, setSelSubject] = useState(subjects[0] || 'Science');
  const chapters = useMemo(
    () => getChapters(selBoard, selClass, selSubject),
    [getChapters, selBoard, selClass, selSubject]
  );
  const deletedTopics = useMemo(
    () => getDeletedTopics(selBoard, selClass, selSubject),
    [getDeletedTopics, selBoard, selClass, selSubject]
  );
  const activeSubjectEntry = useMemo(
    () => getSubjectEntry(selBoard, selClass, selSubject),
    [getSubjectEntry, selBoard, selClass, selSubject]
  );
  const [selChapter, setSelChapter] = useState(chapters[0] || '');

  useEffect(() => {
    if (subjects.length > 0 && !subjects.includes(selSubject)) {
      const nextSubj = subjects[0];
      setSelSubject(nextSubj);
      setSelChapter(getChapters(selBoard, selClass, nextSubj)[0] || '');
    } else if (chapters.length > 0 && !chapters.includes(selChapter)) {
      setSelChapter(chapters[0]);
    }
  }, [subjects, selSubject, chapters, selChapter, selBoard, selClass, getChapters]);

  // Topic Drill state
  const [topicDrill, setTopicDrill] = useState<GeneratedPaper | null>(null);
  const [topicDrillLoading, setTopicDrillLoading] = useState(false);
  const [topicDrillError, setTopicDrillError] = useState<string | null>(null);
  const [topicDrillAnswers, setTopicDrillAnswers] = useState<Record<string, number>>({});
  const [topicDrillRevealed, setTopicDrillRevealed] = useState<Record<string, boolean>>({});

  // Rapid Fire state (syllabus-locked to 2026-27 masterSyllabus)
  const [rfActive, setRfActive] = useState(false);
  const [rfFinished, setRfFinished] = useState(false);
  const [rfLoading, setRfLoading] = useState(false);
  const [rfError, setRfError] = useState<string | null>(null);
  const [rfTime, setRfTime] = useState(60);
  const [rfIndex, setRfIndex] = useState(0);
  const [rfScore, setRfScore] = useState(0);
  const [rfCombo, setRfCombo] = useState(0);
  const [rfAnswered, setRfAnswered] = useState(0);
  const [rfCorrect, setRfCorrect] = useState(0);
  const [rfFeedback, setRfFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [rfDeck, setRfDeck] = useState<RapidFireApiQuestion[]>([]);
  const [rfSourceLabel, setRfSourceLabel] = useState<string>('');

  // Adaptive Exam Trainer state
  const [adpDifficulty, setAdpDifficulty] = useState<AdaptiveDifficulty>('Standard');
  const [adpStreak, setAdpStreak] = useState(0);
  const [adpQuestion, setAdpQuestion] = useState<AdaptiveQuestion | null>(null);
  const [adpPicked, setAdpPicked] = useState<number | null>(null);
  const [adpLoading, setAdpLoading] = useState(false);
  const [adpError, setAdpError] = useState<string | null>(null);
  const [adpFocusConcept, setAdpFocusConcept] = useState<string>('');
  const [adpStats, setAdpStats] = useState({ answered: 0, correct: 0, promoted: 0 });

  // Flashcards state
  const [cards, setCards] = useState<Flashcard[]>(STARTER_FLASHCARDS);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<string[]>([]);
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);
  const [fcTopic, setFcTopic] = useState('');
  const [fcLoading, setFcLoading] = useState(false);
  const [fcError, setFcError] = useState<string | null>(null);

  // Weak-Area Coach state
  const [drill, setDrill] = useState<WeakDrill | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, number>>({});
  const [rePracticeAnswers, setRePracticeAnswers] = useState<Record<string, number>>({});
  const [rePracticeRevealed, setRePracticeRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!rfActive) return;
    const id = window.setInterval(() => {
      setRfTime((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          setRfActive(false);
          setRfFinished(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [rfActive]);

  useEffect(() => {
    if (rfFinished) {
      onRecordRapidFireScore(rfScore);
      const pct = rfAnswered > 0 ? Math.round((rfCorrect / rfAnswered) * 100) : 0;
      if (pct >= 80 || rfScore >= 100) {
        fireCelebrationConfetti();
      }
      onShowToast(`Sprint done! Score ${rfScore} · ${rfCorrect}/${rfAnswered} right`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rfFinished]);

  const chapterKey = useMemo(
    () => makeSeenChapterKey(selBoard, selClass, selSubject, selChapter || selSubject),
    [selBoard, selClass, selSubject, selChapter]
  );

  const buildSafeFallbackDeck = (): RapidFireApiQuestion[] => {
    const blockedLower = deletedTopics
      .map((t) => t.toLowerCase().trim())
      .filter((t) => t.length >= 4);
    const subjToken = selSubject.toLowerCase().split(' ')[0];

    const isAllowed = (text: string) => {
      const lower = text.toLowerCase();
      return !blockedLower.some((b) => lower.includes(b));
    };

    const allowedPool = RAPID_FIRE_BANK.filter(
      (q) => isAllowed(`${q.topic} ${q.question} ${q.explanation}`)
    );
    const matched = allowedPool.filter(
      (q) =>
        q.subject.toLowerCase().includes(subjToken) && q.classLevel === selClass
    );
    const subjectMatched = allowedPool.filter((q) =>
      q.subject.toLowerCase().includes(subjToken)
    );
    const sourcePool =
      matched.length >= 4
        ? matched
        : subjectMatched.length >= 4
        ? subjectMatched
        : allowedPool.length > 0
        ? allowedPool
        : RAPID_FIRE_BANK;
    const dailySeed = getDailyRotationContext().seed;
    return seededShuffle(sourcePool, `${dailySeed}-${chapterKey}`).map((q) => ({
      ...q,
      chapter: selChapter || q.topic,
    }));
  };

  const startRapidFire = async () => {
    setRfLoading(true);
    setRfError(null);
    setRfFinished(false);
    setRfFeedback(null);

    try {
      const res = await studyApi.generateRapidFire({
        board: selBoard,
        classLevel: selClass,
        subject: selSubject,
        chapter: selChapter || selSubject,
        allowedChapters: chapters,
        deletedTopics,
        seenQuestions: getSeenQuestions(chapterKey),
        randomSeed: generateRandomSeed(),
      });

      const validQuestions = Array.isArray(res.questions)
        ? res.questions.filter(
            (q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length >= 2
          )
        : [];

      if (validQuestions.length > 0) {
        recordSeenQuestions(
          chapterKey,
          validQuestions.map((q) => q.question)
        );
        setRfDeck(validQuestions);
        setRfSourceLabel(`${selBoard} ${selClass} · ${selChapter || selSubject} (${res.session || activeSession})`);
      } else {
        setRfDeck(buildSafeFallbackDeck());
        setRfSourceLabel(`${selBoard} ${selClass} · Safe Syllabus Bank`);
      }
    } catch (err) {
      setRfError(
        err instanceof Error
          ? `${err.message} Loaded safe offline questions instead.`
          : 'Loaded safe offline questions.'
      );
      setRfDeck(buildSafeFallbackDeck());
      setRfSourceLabel(`${selBoard} ${selClass} · Safe Offline Bank`);
    } finally {
      setRfIndex(0);
      setRfScore(0);
      setRfCombo(0);
      setRfAnswered(0);
      setRfCorrect(0);
      setRfTime(60);
      setRfLoading(false);
      setRfActive(true);
      smoothScrollToElement('practice-question-start', 120);
      onShowToast('Questions Ready! Scroll down to solve & earn XP');
    }
  };

  const fetchAdaptiveQuestion = async (
    targetDifficulty: AdaptiveDifficulty = adpDifficulty,
    focusConcept?: string
  ) => {
    setAdpLoading(true);
    setAdpError(null);
    setAdpPicked(null);
    try {
      const res = await studyApi.generateAdaptiveQuestion({
        board: selBoard,
        classLevel: selClass,
        subject: selSubject,
        chapter: selChapter || selSubject,
        allowedChapters: chapters,
        deletedTopics,
        difficulty: targetDifficulty,
        focusConcept: focusConcept || undefined,
        seenQuestions: getSeenQuestions(chapterKey),
        randomSeed: generateRandomSeed(),
      });
      recordSeenQuestions(chapterKey, [res.question]);
      setAdpDifficulty(targetDifficulty);
      setAdpFocusConcept(focusConcept || '');
      setAdpQuestion(res);
      smoothScrollToElement('adaptive-question-start', 120);
      onShowToast('Questions Ready! Scroll down to solve & earn XP');
    } catch (err) {
      setAdpError(
        err instanceof Error
          ? err.message
          : 'Could not load an adaptive question right now. Please try again.'
      );
    } finally {
      setAdpLoading(false);
    }
  };

  const handleAdaptivePick = (optIdx: number) => {
    if (!adpQuestion || adpPicked !== null) return;
    const isCorrect = optIdx === adpQuestion.correctIndex;
    setAdpPicked(optIdx);

    onRecordQuestionAttempt({
      isCorrect,
      missed: isCorrect
        ? undefined
        : {
            id: adpQuestion.id,
            subject: selSubject,
            topic: adpQuestion.topic || selChapter || 'Adaptive Trainer',
            question: adpQuestion.question,
            correctAnswer: adpQuestion.options[adpQuestion.correctIndex] || '',
            options: adpQuestion.options,
            correctIndex: adpQuestion.correctIndex,
            explanation: `${adpQuestion.ncertHint} Rule/Formula: ${adpQuestion.keyRuleOrFormula}. ${adpQuestion.explanation}`,
          },
    });

    if (isCorrect) {
      const nextStreak = adpStreak + 1;
      let promoted = false;
      let nextDiff = adpDifficulty;

      if (nextStreak >= 2) {
        if (adpDifficulty === 'Foundation') {
          nextDiff = 'Standard';
          promoted = true;
        } else if (adpDifficulty === 'Standard') {
          nextDiff = 'Competency / HOTS';
          promoted = true;
        }
      }

      if (promoted) {
        setAdpDifficulty(nextDiff);
        setAdpStreak(0);
        setAdpStats((s) => ({
          answered: s.answered + 1,
          correct: s.correct + 1,
          promoted: s.promoted + 1,
        }));
        fireCelebrationConfetti();
        onShowToast(`Level Up! Promoted to ${nextDiff} · +10 XP`);
      } else {
        setAdpStreak(nextStreak);
        setAdpStats((s) => ({
          ...s,
          answered: s.answered + 1,
          correct: s.correct + 1,
        }));
        onShowToast(
          adpDifficulty === 'Competency / HOTS'
            ? 'Correct at HOTS level! +10 XP'
            : `Correct! +10 XP · ${2 - nextStreak} more to level up`
        );
      }
    } else {
      setAdpStreak(0);
      setAdpStats((s) => ({ ...s, answered: s.answered + 1 }));
      onShowToast('+2 XP · Concept hint unlocked & saved to Weak Spots');
    }
  };

  const handleGenerateTopicDrill = async () => {
    setTopicDrillLoading(true);
    setTopicDrillError(null);
    setTopicDrillAnswers({});
    setTopicDrillRevealed({});
    try {
      const res = await studyApi.generateQuestions({
        board: selBoard,
        classLevel: selClass,
        subject: selSubject,
        chapter: selChapter || selSubject,
        mode: 'topic_drill',
        difficulty: 'Mixed',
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
      setTopicDrill(res);
      smoothScrollToElement('topic-drill-start', 120);
      onShowToast('Questions Ready! Scroll down to solve & earn XP');
    } catch (err) {
      setTopicDrillError(err instanceof Error ? err.message : 'Unable to generate topic drill.');
    } finally {
      setTopicDrillLoading(false);
    }
  };

  const handleTopicDrillPick = (q: ExamQuestion, optIdx: number) => {
    if (topicDrillAnswers[q.id] !== undefined) return;
    const right = optIdx === q.correctIndex;
    setTopicDrillAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
    setTopicDrillRevealed((prev) => ({ ...prev, [q.id]: true }));
    onRecordQuestionAttempt({
      isCorrect: right,
      missed: right
        ? undefined
        : {
            id: q.id,
            subject: selSubject,
            topic: q.topic || selChapter || 'Topic Drill',
            question: q.question,
            correctAnswer: q.options[q.correctIndex] || q.answer,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.answer,
          },
    });
    if (right) {
      onShowToast('Correct! +10 XP');
    } else {
      onShowToast('+2 XP · Saved to Weak Spots');
    }
  };

  const answerRapidFire = (optIdx: number) => {
    if (!rfActive || rfFeedback || rfDeck.length === 0) return;
    const current = rfDeck[rfIndex % rfDeck.length];
    const right = optIdx === current.correctIndex;
    setRfAnswered((a) => a + 1);
    if (right) {
      const nextCombo = rfCombo + 1;
      const mult = Math.min(4, Math.floor(nextCombo / 2) + 1);
      setRfCombo(nextCombo);
      setRfCorrect((c) => c + 1);
      setRfScore((s) => s + 10 * mult);
      setRfFeedback('correct');
      onRecordQuestionAttempt({ isCorrect: true });
    } else {
      setRfCombo(0);
      setRfFeedback('wrong');
      onRecordQuestionAttempt({
        isCorrect: false,
        missed: {
          id: current.id,
          subject: current.subject || selSubject,
          topic: current.topic || current.chapter || selChapter || selSubject,
          question: current.question,
          correctAnswer: current.options[current.correctIndex] || '',
          options: current.options,
          correctIndex: current.correctIndex,
          explanation: current.explanation,
        },
      });
    }

    window.setTimeout(() => {
      setRfFeedback(null);
      setRfIndex((i) => i + 1);
    }, 420);
  };

  const handleCardDecision = (gotIt: boolean) => {
    const card = cards[cardIdx];
    if (!card) return;
    if (gotIt) {
      setMastered((m) => (m.includes(card.id) ? m : [...m, card.id]));
    } else {
      setReviewQueue((q) => (q.includes(card.id) ? q : [...q, card.id]));
    }
    setFlipped(false);
    if (cardIdx + 1 >= cards.length) {
      if (gotIt && mastered.length + 1 >= cards.length) {
        fireCelebrationConfetti();
        onShowToast('Deck mastered!');
      }
      setCardIdx(0);
    } else {
      setCardIdx((i) => i + 1);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (!fcTopic.trim()) return;
    setFcLoading(true);
    setFcError(null);
    try {
      const deck = await studyApi.generateFlashcards({
        classLevel: selClass,
        board: selBoard,
        subject: selSubject,
        topic: fcTopic.trim() || selChapter,
      });
      if (deck.cards?.length > 0) {
        setCards(deck.cards);
        setCardIdx(0);
        setFlipped(false);
        setMastered([]);
        setReviewQueue([]);
        onShowToast(`Loaded ${deck.cards.length} AI flashcards!`);
      }
    } catch (err) {
      setFcError(err instanceof Error ? err.message : 'Unable to create flashcards.');
    } finally {
      setFcLoading(false);
    }
  };

  const handleStartWeakDrill = async () => {
    if (missedQuestions.length === 0) return;
    setDrillLoading(true);
    setDrillError(null);
    setDrillAnswers({});
    try {
      const res = await studyApi.generateWeakAreaDrill(missedQuestions, selBoard, selClass);
      setDrill(res);
    } catch (err) {
      setDrillError(err instanceof Error ? err.message : 'Unable to build drill.');
    } finally {
      setDrillLoading(false);
    }
  };

  const handleRePracticePick = (m: MissedQuestion, optIdx: number) => {
    if (rePracticeAnswers[m.id] !== undefined) return;
    const isCorrect = typeof m.correctIndex === 'number' && optIdx === m.correctIndex;
    setRePracticeAnswers((prev) => ({ ...prev, [m.id]: optIdx }));
    setRePracticeRevealed((prev) => ({ ...prev, [m.id]: true }));
    onRecordQuestionAttempt({
      isCorrect,
      missed: isCorrect
        ? undefined
        : {
            id: m.id,
            subject: m.subject,
            topic: m.topic,
            question: m.question,
            correctAnswer: m.correctAnswer,
            options: m.options,
            correctIndex: m.correctIndex,
            explanation: m.explanation,
          },
    });
    if (isCorrect) {
      fireCelebrationConfetti();
      onShowToast('Nailed it! +10 XP');
    } else {
      onShowToast('+2 XP · Review the explanation below.');
    }
  };

  const activeRfQ = rfDeck.length > 0 ? rfDeck[rfIndex % rfDeck.length] : null;
  const activeCard = cards[cardIdx];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="mb-1.5">
            <SyllabusBadge
              session={activeSubjectEntry?.session || activeSession}
              isCustom={Boolean(activeSubjectEntry?.isCustom)}
            />
          </div>
          <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
            Interactive Practice Arena
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Train speed, 50% competency chapter drills, active recall, and fix missed concepts.
          </p>
        </div>

        <div className="flex max-w-full overflow-x-auto whitespace-nowrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          {[
            { id: 'rapid' as const, label: '60s Rapid Fire' },
            { id: 'adaptive' as const, label: 'Adaptive Trainer' },
            { id: 'drills' as const, label: 'Topic Drills' },
            { id: 'flashcards' as const, label: 'Flashcards' },
            { id: 'coach' as const, label: 'Weak-Area Coach' },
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
        currentStep={rfActive || Boolean(adpQuestion) || Boolean(topicDrill) ? 3 : rfLoading || adpLoading || topicDrillLoading ? 2 : 1}
        step2Label="Tap Start"
        step3Label="Solve & Earn XP"
      />

      {!rfActive && <AdSlotHeader />}

      {/* Dynamic Board / Class / Subject / Chapter Selector Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            aria-label="Practice board"
            value={selBoard}
            onChange={(e) => {
              const next = normalizeBoard(e.target.value);
              setSelBoard(next);
              const nextSubjs = getSubjects(next, selClass);
              const first = nextSubjs[0] || 'Science';
              setSelSubject(first);
              setSelChapter(getChapters(next, selClass, first)[0] || '');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white min-h-[40px]"
          >
            {boards.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Practice class"
            value={selClass}
            onChange={(e) => {
              const nextClass = e.target.value;
              setSelClass(nextClass);
              const nextSubjs = getSubjects(selBoard, nextClass);
              const first = nextSubjs.includes(selSubject) ? selSubject : nextSubjs[0] || 'Science';
              setSelSubject(first);
              setSelChapter(getChapters(selBoard, nextClass, first)[0] || '');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white min-h-[40px]"
          >
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Practice subject"
            value={selSubject}
            onChange={(e) => {
              const nextSubj = e.target.value;
              setSelSubject(nextSubj);
              setSelChapter(getChapters(selBoard, selClass, nextSubj)[0] || '');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white min-h-[40px]"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Practice chapter"
            value={selChapter}
            onChange={(e) => setSelChapter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white min-h-[40px]"
          >
            {chapters.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>

        {deletedTopics.length > 0 && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Strictly excludes {deletedTopics.length} deleted topic
            {deletedTopics.length === 1 ? '' : 's'} (e.g., {deletedTopics.slice(0, 3).join(', ')}) ·
            50% Competency-Based blueprint.
          </p>
        )}
      </div>

      {/* Adaptive Exam Trainer Mode */}
      {tab === 'adaptive' && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <TrendingUp className="w-4 h-4" />
                  <span>Adaptive Exam Trainer · 100% Free</span>
                </div>
                <h2 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
                  {selChapter || selSubject} — Smart Level-Up Training
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                  Get <strong className="text-emerald-600 dark:text-emerald-400">2 right in a row</strong>{' '}
                  to automatically jump to CBSE Competency / HOTS level. Get one wrong and receive
                  an NCERT concept hint, the exact rule/formula, and a similar practice question.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 text-xs font-mono tabular-nums shrink-0">
                <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  Streak: <strong className="text-amber-600 dark:text-amber-400">{adpStreak}/2</strong>
                </div>
                <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  Score: <strong className="text-emerald-600 dark:text-emerald-400">{adpStats.correct}/{adpStats.answered}</strong>
                </div>
                {adpStats.promoted > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                    {adpStats.promoted}× Level Up
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Level:
                </span>
                {(['Foundation', 'Standard', 'Competency / HOTS'] as AdaptiveDifficulty[]).map(
                  (lvl) => {
                    const active = adpDifficulty === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setAdpDifficulty(lvl);
                          setAdpStreak(0);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? lvl === 'Competency / HOTS'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="button"
                onClick={() => fetchAdaptiveQuestion(adpDifficulty, '')}
                disabled={adpLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {adpLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {adpLoading
                    ? 'Generating...'
                    : adpQuestion
                    ? 'Next Adaptive Question'
                    : 'Start Adaptive Trainer'}
                </span>
              </button>
            </div>

            {adpError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                {adpError}
              </div>
            )}

            {!adpQuestion && !adpLoading && (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 p-10 text-center space-y-2">
                <TrendingUp className="w-10 h-10 text-indigo-500 mx-auto" />
                <p className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Ready to train at {adpDifficulty} level
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  Every question is unique, locked strictly to {selBoard} {selClass}{' '}
                  <strong>{selChapter || selSubject}</strong>, and awards +10 XP right / +2 XP attempt.
                </p>
              </div>
            )}

            {adpQuestion && !adpLoading && (
              <div id="adaptive-question-start" className="scroll-mt-20 space-y-5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {adpQuestion.topic} · {adpQuestion.questionFormat}
                    {adpFocusConcept ? ` · Targeted Retry` : ''}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <AskSaarthiButton
                      compact
                      question={adpQuestion.question}
                      options={adpQuestion.options}
                      correctAnswer={adpQuestion.options[adpQuestion.correctIndex]}
                      explanation={`${adpQuestion.ncertHint} Rule/Formula: ${adpQuestion.keyRuleOrFormula}. ${adpQuestion.explanation}`}
                      subject={selSubject}
                      chapter={selChapter}
                    />
                    <span
                      className={`px-2.5 py-0.5 rounded-md font-bold ${
                        adpQuestion.difficulty === 'Competency / HOTS'
                          ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                          : adpQuestion.difficulty === 'Standard'
                          ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {adpQuestion.difficulty}
                    </span>
                  </div>
                </div>

                <p className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white leading-snug whitespace-pre-line">
                  {adpQuestion.question}
                </p>

                <div className="grid sm:grid-cols-2 gap-3">
                  {adpQuestion.options.map((opt, oi) => {
                    const isRight = oi === adpQuestion.correctIndex;
                    const isChosen = adpPicked === oi;
                    let cls =
                      'border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white';
                    if (adpPicked !== null) {
                      if (isRight) {
                        cls =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
                      } else if (isChosen) {
                        cls =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                      }
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => handleAdaptivePick(oi)}
                        className={`text-left px-4 py-3.5 min-h-[50px] rounded-2xl border text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                      >
                        <span>
                          <span className="font-mono text-xs mr-2 opacity-70">
                            ({String.fromCharCode(97 + oi)})
                          </span>
                          {opt}
                        </span>
                        {adpPicked !== null && isRight && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {adpPicked !== null && isChosen && !isRight && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {adpPicked !== null && (
                  <div
                    className={`rounded-2xl border p-5 space-y-4 ${
                      adpPicked === adpQuestion.correctIndex
                        ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25'
                        : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`font-display font-bold text-base ${
                          adpPicked === adpQuestion.correctIndex
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-amber-900 dark:text-amber-300'
                        }`}
                      >
                        {adpPicked === adpQuestion.correctIndex
                          ? 'Correct! +10 XP earned'
                          : 'Let’s master this concept (+2 XP · Saved to Weak Spots)'}
                      </p>
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                        Streak: {adpStreak}/2 to level up
                      </span>
                    </div>

                    {/* Highlighted Rule / Formula */}
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Exact Rule / Formula</span>
                      </p>
                      <p className="mt-1 font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {adpQuestion.keyRuleOrFormula}
                      </p>
                    </div>

                    {/* NCERT Concept Hint (especially prominent when wrong) */}
                    {adpPicked !== adpQuestion.correctIndex && (
                      <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-white/90 dark:bg-slate-900 p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>NCERT Concept Hint</span>
                        </p>
                        <p className="mt-1 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                          {adpQuestion.ncertHint}
                        </p>
                      </div>
                    )}

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      <strong>Explanation:</strong> {adpQuestion.explanation}
                    </p>

                    <div className="flex flex-wrap gap-3 pt-1">
                      {adpPicked !== adpQuestion.correctIndex && (
                        <button
                          type="button"
                          onClick={() => fetchAdaptiveQuestion(adpDifficulty, adpQuestion.topic)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Practice Similar Question</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fetchAdaptiveQuestion(adpDifficulty, '')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Next Question ({adpDifficulty})</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Topic Drills Mode */}
      {tab === 'drills' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {selChapter || selSubject} — Board Topic Drill
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                10 fresh questions locked to {selBoard} {selClass} ({activeSubjectEntry?.session || activeSession}): 50% Competency-Based, 20% MCQs, 30% Subjective with marking schemes.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateTopicDrill}
              disabled={topicDrillLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {topicDrillLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{topicDrillLoading ? 'Generating...' : 'Start Chapter Drill'}</span>
            </button>
          </div>

          {topicDrillError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-sm text-rose-700 dark:text-rose-300">
              {topicDrillError}
            </div>
          )}

          {topicDrill && (
            <div id="topic-drill-start" className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 divide-y divide-slate-200 dark:divide-slate-800">
              {topicDrill.questions.map((q, idx) => {
                const picked = topicDrillAnswers[q.id];
                const isOpen = Boolean(topicDrillRevealed[q.id]);
                const hasOptions = Array.isArray(q.options) && q.options.length > 0;
                return (
                  <div key={q.id} className="py-5 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {q.section} · {q.type} · {q.difficulty}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <AskSaarthiButton
                          compact
                          question={q.question}
                          options={q.options}
                          correctAnswer={
                            hasOptions && q.correctIndex >= 0
                              ? q.options[q.correctIndex] || q.answer
                              : q.answer
                          }
                          explanation={q.markingScheme.join(' | ')}
                          subject={selSubject}
                          chapter={selChapter}
                        />
                        <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                          {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                        </span>
                      </div>
                    </div>
                    {q.casePassage && (
                      <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300">
                        {q.casePassage}
                      </div>
                    )}
                    <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
                      <span className="font-mono mr-2 text-indigo-600 dark:text-indigo-400">
                        Q{idx + 1}.
                      </span>
                      {q.question}
                    </p>
                    {hasOptions && (
                      <div className="mt-3 grid sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, oi) => {
                          const right = oi === q.correctIndex;
                          const chosen = picked === oi;
                          let cls =
                            'border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-800 dark:text-slate-200';
                          if (picked !== undefined) {
                            if (right)
                              cls =
                                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                            else if (chosen)
                              cls =
                                'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => handleTopicDrillPick(q, oi)}
                              className={`text-left px-3.5 py-2.5 min-h-[42px] rounded-xl border text-sm flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                            >
                              <span>
                                <span className="font-mono text-xs mr-2 opacity-70">
                                  ({String.fromCharCode(97 + oi)})
                                </span>
                                {opt}
                              </span>
                              {picked !== undefined && right && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              {picked !== undefined && chosen && !right && (
                                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!hasOptions && !isOpen && (
                      <button
                        type="button"
                        onClick={() => setTopicDrillRevealed((p) => ({ ...p, [q.id]: true }))}
                        className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Reveal Marking Scheme
                      </button>
                    )}
                    {isOpen && (
                      <div className="mt-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-sm">
                        <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                          Marking Scheme Answer
                        </p>
                        <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-line">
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
                  </div>
                );
              })}
              {(() => {
                const mcqQs = topicDrill.questions.filter(
                  (q) => Array.isArray(q.options) && q.options.length > 0
                );
                const answeredMcqs = mcqQs.filter((q) => topicDrillAnswers[q.id] !== undefined);
                if (mcqQs.length === 0 || answeredMcqs.length === 0) return null;
                const rightMcqs = answeredMcqs.filter(
                  (q) => topicDrillAnswers[q.id] === q.correctIndex
                ).length;
                const pct = Math.round((rightMcqs / answeredMcqs.length) * 100);
                return (
                  <div className="pt-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
                      Topic Drill Score: <strong>{rightMcqs}/{answeredMcqs.length}</strong> ({pct}% accuracy)
                    </p>
                    <WhatsAppShareButton
                      title={`${selChapter || selSubject} Topic Drill (${selBoard} ${selClass})`}
                      scoreText={`${rightMcqs}/${answeredMcqs.length} (${pct}% accuracy)`}
                      label="Challenge 3 Friends on WhatsApp to Beat My Score"
                    />
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* Rapid Fire Mode */}
      {tab === 'rapid' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10">
          {!rfActive && !rfFinished && (
            <div className="text-center max-w-lg mx-auto py-8">
              <Zap className="w-12 h-12 text-amber-500 mx-auto" />
              <h2 className="mt-4 font-display font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                60-Second Rapid Fire
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Strictly locked to <strong>{selBoard} {selClass}</strong> ·{' '}
                <strong>{selChapter || selSubject}</strong> ({activeSubjectEntry?.session || activeSession}).
                Zero out-of-syllabus or deleted topics, plus up to{' '}
                <strong className="text-amber-600 dark:text-amber-400">4×</strong> combo multipliers.
              </p>
              <p className="mt-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Personal Best: {profile.rapidFireBest} pts · +10 XP right · +2 XP attempt
              </p>
              {deletedTopics.length > 0 && (
                <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">
                  Blocking {deletedTopics.length} deleted topic
                  {deletedTopics.length === 1 ? '' : 's'} automatically.
                </p>
              )}
              <button
                type="button"
                onClick={startRapidFire}
                disabled={rfLoading}
                className="mt-7 inline-flex items-center justify-center gap-2 px-8 py-3.5 min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {rfLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {rfLoading ? 'Building Syllabus-Locked Sprint...' : 'Start 60-Second Sprint'}
                </span>
              </button>
            </div>
          )}

          {rfError && !rfActive && (
            <p className="mt-3 text-center text-xs text-amber-700 dark:text-amber-400">
              {rfError}
            </p>
          )}

          {rfActive && activeRfQ && (
            <div id="practice-question-start" className="scroll-mt-20">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex items-center gap-2 font-mono tabular-nums font-bold text-2xl text-slate-900 dark:text-white">
                  <Timer className={`w-5 h-5 ${rfTime <= 10 ? 'text-rose-500' : 'text-indigo-600 dark:text-indigo-400'}`} />
                  <span>{rfTime}s</span>
                </div>
                <div className="flex items-center gap-5 text-sm font-mono tabular-nums">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    Score {rfScore}
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    {rfCombo > 0 ? `${Math.min(4, Math.floor(rfCombo / 2) + 1)}× Combo` : '1×'}
                  </span>
                </div>
              </div>

              <div
                className={`mt-6 transition-transform duration-150 ${
                  rfFeedback === 'correct'
                    ? 'scale-[1.01]'
                    : rfFeedback === 'wrong'
                    ? 'translate-x-0.5'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {activeRfQ.subject} · {activeRfQ.topic}
                    {rfSourceLabel ? ` · ${rfSourceLabel}` : ''}
                  </p>
                  <AskSaarthiButton
                    compact
                    question={activeRfQ.question}
                    options={activeRfQ.options}
                    correctAnswer={activeRfQ.options[activeRfQ.correctIndex]}
                    explanation={activeRfQ.explanation}
                    subject={activeRfQ.subject || selSubject}
                    chapter={activeRfQ.chapter || selChapter}
                  />
                </div>
                <h3 className="mt-2 font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug">
                  {activeRfQ.question}
                </h3>

                <div className="mt-6 grid sm:grid-cols-2 gap-3">
                  {activeRfQ.options.map((opt, i) => {
                    let cls =
                      'border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white';
                    if (rfFeedback && i === activeRfQ.correctIndex) {
                      cls =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200';
                    }
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => answerRapidFire(i)}
                        className={`text-left px-4 py-4 min-h-[56px] rounded-2xl border text-sm sm:text-base font-medium transition-colors cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {rfFinished && (
            <div className="space-y-6 py-6">
              <div className="text-center max-w-md mx-auto">
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  Sprint Complete
                </p>
                <p className="mt-2 font-mono tabular-nums font-extrabold text-5xl text-slate-900 dark:text-white">
                  {rfScore}
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {rfCorrect}/{rfAnswered} right (
                  {rfAnswered > 0 ? Math.round((rfCorrect / rfAnswered) * 100) : 0}% accuracy)
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startRapidFire}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <WhatsAppShareButton
                    title={`60-Second Rapid Fire (${selBoard} ${selClass} ${selSubject})`}
                    scoreText={`${rfScore} pts (${rfCorrect}/${rfAnswered} right · ${
                      rfAnswered > 0 ? Math.round((rfCorrect / rfAnswered) * 100) : 0
                    }% accuracy)`}
                    label="Challenge 3 Friends on WhatsApp to Beat My Score"
                  />
                </div>
              </div>
              <RecommendedBooksCard
                board={selBoard}
                classLevel={selClass}
                subject={selSubject}
              />
              <AdSlotBottom />
            </div>
          )}
        </div>
      )}

      {/* Flashcard Swipe Mode */}
      {tab === 'flashcards' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={fcTopic}
              onChange={(e) => setFcTopic(e.target.value)}
              placeholder="Generate a custom AI deck (e.g., Mughal Empire, Chemical Bonding)..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            />
            <button
              type="button"
              onClick={handleGenerateFlashcards}
              disabled={fcLoading || !fcTopic.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              {fcLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Generate Deck</span>
            </button>
          </div>
          {fcError && <p className="text-sm text-rose-600 dark:text-rose-400">{fcError}</p>}

          <div className="max-w-xl mx-auto">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3 font-mono tabular-nums">
              <span>
                Card {cardIdx + 1} / {cards.length}
              </span>
              <span>
                Mastered {mastered.length} · Retry {reviewQueue.length}
              </span>
            </div>

            {activeCard && (
              <div
                onClick={() => setFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFlipped((f) => !f);
                  }
                }}
                className="perspective-1000 cursor-pointer"
              >
                <div
                  className={`relative min-h-[260px] w-full rounded-3xl transition-transform duration-500 preserve-3d ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 flex flex-col justify-between">
                    <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {activeCard.topic} · Tap card to flip
                    </p>
                    <p className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug text-center">
                      {activeCard.front}
                    </p>
                    <p className="text-xs text-slate-400 text-center">
                      {activeCard.hint ? `Hint: ${activeCard.hint}` : 'Active recall check'}
                    </p>
                  </div>

                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-8 flex flex-col justify-between">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Answer
                    </p>
                    <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white leading-relaxed text-center">
                      {activeCard.back}
                    </p>
                    <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80 text-center">
                      Did you recall it accurately?
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCardDecision(false)}
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-400 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ThumbsDown className="w-4 h-4 text-amber-500" />
                <span>Practice Again</span>
              </button>
              <button
                type="button"
                onClick={() => handleCardDecision(true)}
                className="min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ThumbsUp className="w-4 h-4" />
                <span>Got It</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Personal AI Weak-Area Coach (100% Free) */}
      {tab === 'coach' && (
        <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                    Fix Your Weak Spots
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {missedQuestions.length} missed question
                    {missedQuestions.length === 1 ? '' : 's'} tracked across your sessions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartWeakDrill}
                  disabled={drillLoading || missedQuestions.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  {drillLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Build 5-Min AI Drill</span>
                </button>
              </div>
              {drillError && <p className="text-sm text-rose-600 dark:text-rose-400">{drillError}</p>}

              {drill && (
                <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <div>
                    <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                      {drill.drillTitle}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {drill.focusSummary}
                    </p>
                  </div>
                  <div className="space-y-5">
                    {drill.questions.map((dq, idx) => {
                      const picked = drillAnswers[dq.id];
                      return (
                        <div
                          key={dq.id}
                          className="pt-4 border-t border-slate-100 dark:border-slate-800"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                              Drill Q{idx + 1} · {dq.topic}
                            </p>
                            <AskSaarthiButton
                              compact
                              question={dq.question}
                              options={dq.options}
                              correctAnswer={dq.options[dq.correctIndex]}
                              explanation={dq.explanation}
                              subject={selSubject}
                              chapter={dq.topic}
                            />
                          </div>
                          <p className="mt-1 font-medium text-slate-900 dark:text-white">
                            {dq.question}
                          </p>
                          <div className="mt-3 grid sm:grid-cols-2 gap-2">
                            {dq.options.map((opt, oi) => {
                              const right = oi === dq.correctIndex;
                              let cls =
                                'border-slate-200 dark:border-slate-700 hover:border-indigo-400';
                              if (picked !== undefined) {
                                if (right)
                                  cls =
                                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                                else if (picked === oi)
                                  cls =
                                    'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                              }
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  onClick={() => {
                                    if (picked !== undefined) return;
                                    setDrillAnswers((a) => ({ ...a, [dq.id]: oi }));
                                    onRecordQuestionAttempt({
                                      isCorrect: right,
                                      missed: right
                                        ? undefined
                                        : {
                                            id: dq.id,
                                            subject: 'Weak-Area Drill',
                                            topic: dq.topic,
                                            question: dq.question,
                                            correctAnswer: dq.options[dq.correctIndex] || '',
                                            options: dq.options,
                                            correctIndex: dq.correctIndex,
                                            explanation: dq.explanation,
                                          },
                                    });
                                    if (right) {
                                      onShowToast('Concept cleared! +10 XP');
                                    }
                                  }}
                                  className={`text-left px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm transition-colors cursor-pointer ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {picked !== undefined && (
                            <div className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1">
                              <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                                <Check className="w-4 h-4" />
                                <span>{dq.explanation}</span>
                              </p>
                              <p className="text-amber-700 dark:text-amber-300">
                                Coach tip: {dq.coachTip}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    Re-Practice Saved Weak Spots ({missedQuestions.length})
                  </h3>
                  {Object.keys(rePracticeAnswers).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRePracticeAnswers({});
                        setRePracticeRevealed({});
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Reset Attempt
                    </button>
                  )}
                </div>

                {missedQuestions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No weak spots saved yet — any question you miss in Rapid Fire or the Generator
                    will automatically appear here in your Study Vault so you can re-practice it.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {missedQuestions.map((m) => {
                      const hasOptions =
                        Array.isArray(m.options) &&
                        m.options.length > 0 &&
                        typeof m.correctIndex === 'number' &&
                        m.correctIndex >= 0;
                      const picked = rePracticeAnswers[m.id];
                      const answeredRight =
                        picked !== undefined && hasOptions && picked === m.correctIndex;
                      const isRevealed = Boolean(rePracticeRevealed[m.id]);

                      return (
                        <div
                          key={m.id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {m.subject} · {m.topic} · Missed {m.attempts}×
                              </p>
                              <p className="mt-1 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line">
                                {m.question}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <AskSaarthiButton
                                compact
                                question={m.question}
                                options={m.options}
                                correctAnswer={m.correctAnswer}
                                explanation={m.explanation}
                                subject={m.subject}
                                chapter={m.topic}
                              />
                              <button
                                type="button"
                                onClick={() => onClearMissed(m.id)}
                                className="p-2 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                                aria-label="Remove weak spot"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {hasOptions && m.options && (
                            <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                              {m.options.map((opt, oi) => {
                                const isRight = oi === m.correctIndex;
                                const isChosen = picked === oi;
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
                                    key={oi}
                                    type="button"
                                    onClick={() => handleRePracticePick(m, oi)}
                                    className={`text-left px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                                  >
                                    <span>
                                      <span className="font-mono text-xs mr-2 opacity-70">
                                        ({String.fromCharCode(97 + oi)})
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

                          {!hasOptions && !isRevealed && (
                            <button
                              type="button"
                              onClick={() =>
                                setRePracticeRevealed((prev) => ({ ...prev, [m.id]: true }))
                              }
                              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              Show Answer
                            </button>
                          )}

                          {(isRevealed || picked !== undefined) && (
                            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 p-3.5 text-xs sm:text-sm space-y-2">
                              <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                                Correct Answer: {m.correctAnswer}
                              </p>
                              {m.explanation && (
                                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                  {m.explanation}
                                </p>
                              )}
                              {answeredRight && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClearMissed(m.id);
                                    onShowToast('Removed from Weak Spots!');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Mark Mastered & Clear</span>
                                </button>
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
      )}
    </div>
  );
}
