import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { ACHIEVEMENT_BADGES } from '../data/curriculum';
import { OFFICIAL_PAPERS } from '../data/officialPapers';
import { useProgress } from '../context/ProgressContext';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import {
  getDailyRotationContext,
  getExamCountdown,
  smoothScrollToElement,
} from '../utils/academicEngine';
import type { AppView, MissedQuestion, StudentProfile } from '../types/study';
import { AskSaarthiButton } from './AskSaarthiButton';
import { GuidedTourModal } from './GuidedTourModal';
import { AiMentorBannerCard, HomeToolkitSection } from './HomeToolkitSection';
import { PWAInstallButton } from './PWAInstallButton';
import { SyllabusBadge } from './SyllabusBadge';

interface DashboardViewProps {
  profile: StudentProfile;
  accuracy: number;
  missedCount: number;
  missedQuestions: MissedQuestion[];
  vaultCount: number;
  showReadyBanner?: boolean;
  onDismissReadyBanner?: () => void;
  onNavigate: (view: AppView) => void;
  onUpdateClassBoard: (classLevel: string, board: string) => void;
  onPomodoroComplete: () => void;
  onShowToast: (msg: string) => void;
}

const TIMER_PRESETS = [
  { label: '25m Focus', seconds: 25 * 60, xp: 40 },
  { label: '15m Sprint', seconds: 15 * 60, xp: 40 },
  { label: '5m Break', seconds: 5 * 60, xp: 0 },
];

export function DashboardView({
  profile,
  accuracy,
  missedCount,
  vaultCount,
  showReadyBanner = false,
  onDismissReadyBanner,
  onNavigate,
  onUpdateClassBoard,
  onPomodoroComplete,
  onShowToast,
}: DashboardViewProps) {
  const { boards, classes, activeSession, normalizeBoard, getSubjects, getChapters, customStore } =
    useMasterSyllabus();
  const { recordBonusXp } = useProgress();
  const normalizedBoard = normalizeBoard(profile.board);
  const classSubjects = useMemo(
    () => getSubjects(normalizedBoard, profile.classLevel),
    [getSubjects, normalizedBoard, profile.classLevel]
  );
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const activeSubject = classSubjects.includes(selectedSubject)
    ? selectedSubject
    : classSubjects[0] || '';
  const subjectChapters = useMemo(
    () => (activeSubject ? getChapters(normalizedBoard, profile.classLevel, activeSubject) : []),
    [getChapters, normalizedBoard, profile.classLevel, activeSubject]
  );
  const [presetIdx, setPresetIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TIMER_PRESETS[0].seconds);
  const [running, setRunning] = useState(false);

  const countdown = useMemo(() => getExamCountdown(), []);
  const dailyContext = useMemo(() => getDailyRotationContext(), []);
  const dailySolvedStorageKey = `sp_daily_5m_${dailyContext.dateKey}`;
  const [dailySolved, setDailySolved] = useState<boolean>(() => {
    try {
      return localStorage.getItem(dailySolvedStorageKey) === '1';
    } catch {
      return false;
    }
  });
  const [showDailyAnswer, setShowDailyAnswer] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const dailyFiveMark = useMemo(() => {
    const exactMatch = OFFICIAL_PAPERS.filter(
      (p) =>
        p.classLevel === profile.classLevel &&
        (p.board.toLowerCase() === normalizedBoard.toLowerCase() ||
          p.board.toLowerCase().includes(normalizedBoard.toLowerCase().split(' ')[0]))
    );
    const classOnly = OFFICIAL_PAPERS.filter((p) => p.classLevel === profile.classLevel);
    const poolPapers =
      exactMatch.length > 0 ? exactMatch : classOnly.length > 0 ? classOnly : OFFICIAL_PAPERS;
    const candidates = poolPapers.flatMap((p) =>
      p.questions
        .filter((q) => q.marks === 5 || q.type === 'LA')
        .map((q) => ({ paper: p, q }))
    );
    if (candidates.length === 0) return null;
    const pickIdx = (dailyContext.dayOfYear + profile.classLevel.length * 3) % candidates.length;
    return candidates[pickIdx];
  }, [dailyContext.dayOfYear, normalizedBoard, profile.classLevel]);

  const handleMarkDailySolved = () => {
    if (dailySolved) return;
    setDailySolved(true);
    try {
      localStorage.setItem(dailySolvedStorageKey, '1');
    } catch {
      // ignore quota errors
    }
    recordBonusXp(25);
    fireCelebrationConfetti();
    onShowToast("Daily 5-Mark Target solved! +25 XP added to your streak.");
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          const preset = TIMER_PRESETS[presetIdx];
          if (preset.xp > 0) {
            onPomodoroComplete();
            fireCelebrationConfetti();
            onShowToast(`Focus session complete! +${preset.xp} XP`);
          } else {
            onShowToast('Break complete! Ready for the next focus sprint.');
          }
          return preset.seconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetIdx, onPomodoroComplete, onShowToast]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const progressPct =
    ((TIMER_PRESETS[presetIdx].seconds - secondsLeft) / TIMER_PRESETS[presetIdx].seconds) * 100;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12 space-y-6">
      {/* Friendly Ready Banner after tapping Start Studying Free */}
      {showReadyBanner && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-emerald-300/80 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-emerald-900 dark:text-emerald-200"
        >
          <p className="text-sm font-semibold leading-snug">
            🎯 Ready! Pick any chapter below to start practicing or download PDFs.
          </p>
          {onDismissReadyBanner && (
            <button
              type="button"
              onClick={onDismissReadyBanner}
              aria-label="Dismiss ready message"
              className="p-1.5 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Greeting & Class Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-3">
            <SyllabusBadge
              session={activeSession}
              isCustom={Boolean(customStore && Object.keys(customStore.overrides).length > 0)}
            />
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>👋 New here? Take a 15-second tour</span>
            </button>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white">
            Welcome back, {profile.name}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            100% Free for All Students · Live XP (+10 correct / +2 attempt), streaks & Weak-Area Coach enabled.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select class"
            value={profile.classLevel}
            onChange={(e) => onUpdateClassBoard(e.target.value, normalizedBoard)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 min-h-[42px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Select board"
            value={normalizedBoard}
            onChange={(e) => onUpdateClassBoard(profile.classLevel, e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 min-h-[42px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {boards.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Personalized Class Subjects & Quick Chapters */}
      {classSubjects.length > 0 && (
        <section
          aria-label={`Your ${profile.classLevel} subjects and chapters`}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                Your {profile.classLevel} Subjects
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {normalizedBoard} · Session {activeSession} · Tap any chapter to practice or open PDF notes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pdf-library')}
              className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Open PDF Library →
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {classSubjects.map((subject) => {
              const active = subject === activeSubject;
              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => setSelectedSubject(subject)}
                  className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300'
                  }`}
                >
                  {subject}
                </button>
              );
            })}
          </div>

          {subjectChapters.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {subjectChapters.slice(0, 6).map((ch) => (
                <div
                  key={ch}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                    {ch}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('practice');
                        onShowToast(`Starting ${activeSubject} practice · ${ch}`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Practice
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('pdf-library');
                        onShowToast(`Open PDF notes for ${ch}`);
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-400 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Prominent Free 24/7 AI Study Mentor Banner Card near top */}
      <AiMentorBannerCard />

      {/* 4-Metric Progress Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Daily Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums font-bold text-3xl text-slate-900 dark:text-white">
            {profile.streakDays}
            <span className="text-base font-normal text-slate-500 ml-1">days</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {profile.streakFreezesLeft} freeze{profile.streakFreezesLeft === 1 ? '' : 's'} left
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total XP</span>
            <Sparkles className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums font-bold text-3xl text-slate-900 dark:text-white">
            {profile.xp}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Best Rapid Fire: {profile.rapidFireBest}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Accuracy</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums font-bold text-3xl text-slate-900 dark:text-white">
            {accuracy}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {profile.questionsAnswered} solved
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Study Vault</span>
            <BookOpenCheck className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums font-bold text-3xl text-slate-900 dark:text-white">
            {vaultCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {missedCount} weak spot{missedCount === 1 ? '' : 's'} tracked
          </p>
        </div>
      </div>

      {/* 2027 Exam Countdown & Today's Target Card */}
      <section
        aria-label={`${countdown.examYear} Exam Countdown and Today's Target`}
        className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white p-5 sm:p-6 shadow-lg shadow-indigo-900/15"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="rounded-2xl bg-white/15 border border-white/25 px-4 py-3 text-center shrink-0 min-w-[92px]">
              <p className="font-mono tabular-nums font-extrabold text-3xl sm:text-4xl leading-none">
                {countdown.isOngoing ? 'LIVE' : countdown.daysLeft}
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-indigo-100">
                {countdown.isOngoing ? 'Exams On' : 'Days Left'}
              </p>
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {countdown.examYear} Exam Countdown &amp; Today&apos;s Target
                </span>
              </div>
              <h2 className="mt-1 font-display font-bold text-lg sm:text-xl leading-snug">
                {countdown.isOngoing
                  ? `${countdown.examYear} Board & Annual Exams are underway!`
                  : `${countdown.daysLeft} days until ${countdown.examYear} Board & Annual Exams (${countdown.targetDateLabel})`}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-indigo-100 leading-relaxed">
                Today&apos;s focus: <strong className="text-white">{dailyContext.lensTitle}</strong> ·{' '}
                {normalizedBoard} {profile.classLevel} · Session {activeSession}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                smoothScrollToElement('daily-5mark-card', 60);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Target className="w-4 h-4 shrink-0" />
              <span>
                {dailySolved
                  ? "Today's 5-Mark Question Solved ✓"
                  : "Solve Today's 5-Mark Predicted Question (+25 XP)"}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Study Launchpad */}
        <div className="lg:col-span-8 space-y-6">
          {/* Inline Daily 5-Mark Predicted Question Card */}
          {dailyFiveMark && (
            <section
              id="daily-5mark-card"
              aria-label="Today's 5-Mark Predicted Question"
              className="scroll-mt-24 rounded-2xl border border-amber-300/80 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Today&apos;s 5-Mark Predicted Question
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {dailyFiveMark.paper.board} · {dailyFiveMark.paper.classLevel} ·{' '}
                    {dailyFiveMark.paper.subject}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {dailySolved ? 'Earned +25 XP' : '5 Marks · +25 XP'}
                </span>
              </div>

              <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                {dailyFiveMark.q.question}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDailyAnswer((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-400 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  {showDailyAnswer ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>{showDailyAnswer ? 'Hide Model Answer' : 'Reveal Model Answer'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleMarkDailySolved}
                  disabled={dailySolved}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl text-xs font-bold transition-colors ${
                    dailySolved
                      ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 cursor-default'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {dailySolved ? 'Completed Today (+25 XP)' : 'Mark Solved (+25 XP)'}
                  </span>
                </button>

                <AskSaarthiButton
                  question={dailyFiveMark.q.question}
                  correctAnswer={dailyFiveMark.q.correctAnswer}
                  explanation={dailyFiveMark.q.markingScheme.join(' | ')}
                  subject={dailyFiveMark.paper.subject}
                  chapter={dailyFiveMark.paper.title}
                />
              </div>

              {showDailyAnswer && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 space-y-2.5 text-xs sm:text-sm">
                  <p className="font-bold text-emerald-900 dark:text-emerald-300">
                    Topper Model Answer &amp; Board Marking Scheme
                  </p>
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                    {dailyFiveMark.q.correctAnswer}
                  </p>
                  {dailyFiveMark.q.markingScheme.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300">
                      {dailyFiveMark.q.markingScheme.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}

          <HomeToolkitSection onNavigate={onNavigate} onShowToast={onShowToast} />
        </div>

        {/* Right Column: Pomodoro Focus Timer & Badges */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Timer className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                Focus Timer
              </h3>
              <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                {TIMER_PRESETS[presetIdx].xp > 0 ? `+${TIMER_PRESETS[presetIdx].xp} XP` : 'Break'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {TIMER_PRESETS.map((p, i) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setPresetIdx(i);
                    setSecondsLeft(p.seconds);
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    presetIdx === i
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {p.label.split(' ')[0]}
                </button>
              ))}
            </div>

            <div className="my-6 text-center">
              <p className="font-mono tabular-nums font-bold text-5xl tracking-tight text-slate-900 dark:text-white">
                {mins}:{secs}
              </p>
              <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, progressPct)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(TIMER_PRESETS[presetIdx].seconds);
                }}
                aria-label="Reset timer"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 text-center">
              {profile.pomodorosCompleted} focus session
              {profile.pomodorosCompleted === 1 ? '' : 's'} completed
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Badges
            </h3>
            <div className="mt-4 space-y-3">
              {ACHIEVEMENT_BADGES.map((badge) => {
                const unlocked = profile.unlockedBadges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`flex items-start justify-between gap-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800 ${
                      unlocked ? '' : 'opacity-50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {badge.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {badge.requirement}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        unlocked
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {unlocked ? 'Earned' : 'Locked'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <GuidedTourModal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
