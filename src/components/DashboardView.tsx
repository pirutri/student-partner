import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  FileText,
  Flame,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENT_BADGES } from '../data/curriculum';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { fireCelebrationConfetti } from '../hooks/useStudyStore';
import type { AppView, MissedQuestion, StudentProfile } from '../types/study';
import { PWAInstallButton } from './PWAInstallButton';
import { SyllabusBadge } from './SyllabusBadge';

interface DashboardViewProps {
  profile: StudentProfile;
  accuracy: number;
  missedCount: number;
  missedQuestions: MissedQuestion[];
  vaultCount: number;
  remainingFreeGenerations: number;
  onNavigate: (view: AppView) => void;
  onOpenPro: () => void;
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
  remainingFreeGenerations,
  onNavigate,
  onOpenPro,
  onUpdateClassBoard,
  onPomodoroComplete,
  onShowToast,
}: DashboardViewProps) {
  const { boards, classes, activeSession, normalizeBoard, customStore } = useMasterSyllabus();
  const normalizedBoard = normalizeBoard(profile.board);
  const [presetIdx, setPresetIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TIMER_PRESETS[0].seconds);
  const [running, setRunning] = useState(false);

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-8">
      {/* Greeting & Class Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <div className="mb-1.5">
            <SyllabusBadge
              session={activeSession}
              isCustom={Boolean(customStore && Object.keys(customStore.overrides).length > 0)}
            />
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white">
            Welcome back, {profile.name}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            {profile.isPro
              ? 'Exam Pass Active · Unlimited Board Examiner scans, Top 30 Likely mode & mock papers ready.'
              : `${remainingFreeGenerations} free AI generations left today · Get a one-time Exam Pass anytime.`}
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

      {/* Main Two-Column Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Study Launchpad */}
        <div className="lg:col-span-8 space-y-6">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              Start a study session
            </h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 p-5 transition-colors cursor-pointer group"
              >
                <Sparkles className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-white">
                  Exam Question Generator
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Board-pattern MCQs, Assertion-Reasoning, Case Studies & marking schemes from
                  notes, PDFs, or chapters.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                  Generate now <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('cheatsheet')}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-500 p-5 transition-colors cursor-pointer group"
              >
                <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                <h3 className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-white">
                  1-Page Cheat Sheet Maker
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Convert messy chapters or photos into clean formulas, key dates, definitions, and
                  memory tricks.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                  Summarize notes <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('practice')}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400 dark:hover:border-amber-500 p-5 transition-colors cursor-pointer group"
              >
                <Zap className="w-6 h-6 text-amber-500" />
                <h3 className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-white">
                  Rapid Fire & Flashcards
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  60-second MCQ sprints with combo multipliers and swipeable active-recall cards.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 group-hover:translate-x-0.5 transition-transform">
                  Jump in <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('papers')}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 p-5 transition-colors cursor-pointer group"
              >
                <BookOpenCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-white">
                  Sample Paper Hub
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Filterable library of blueprint-accurate CBSE, ICSE, and competitive papers.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                  Browse library <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>

          {/* Pro Tools Row */}
          <div className="pt-2">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                Pro Exam Suite
              </h2>
              {!profile.isPro && (
                <button
                  type="button"
                  onClick={onOpenPro}
                  className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Unlock all (₹99 pass)
                </button>
              )}
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => (profile.isPro ? onNavigate('mock') : onOpenPro())}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-amber-400 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-amber-600 dark:text-amber-400">
                    Full-Length Mock Builder
                  </span>
                  {!profile.isPro && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                </div>
                <p className="mt-2 font-semibold text-slate-900 dark:text-white">
                  40 & 80-mark printable board papers
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Complete Sections A–E with full answer key and PDF print export.
                </p>
              </button>

              <button
                type="button"
                onClick={() => (profile.isPro ? onNavigate('coach') : onOpenPro())}
                className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-amber-400 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-amber-600 dark:text-amber-400">
                    AI Weak-Area Coach
                  </span>
                  {!profile.isPro && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                </div>
                <p className="mt-2 font-semibold text-slate-900 dark:text-white">
                  Daily 5-min weak-spot drills
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {missedCount > 0
                    ? `${missedCount} missed questions ready to drill.`
                    : 'Automatically tracks missed questions across every quiz.'}
                </p>
              </button>
            </div>
          </div>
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
    </div>
  );
}
