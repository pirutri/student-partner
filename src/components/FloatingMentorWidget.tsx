import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import { studyApi } from '../services/api';
import { useSaarthi } from '../context/SaarthiContext';
import type { AppView, MissedQuestion } from '../types/study';
import { getActiveAcademicSession } from '../utils/academicEngine';

const SEEN_AI_WELCOME_KEY = 'seenAiWelcome';

interface FloatingMentorWidgetProps {
  board: string;
  classLevel: string;
  activeView: AppView;
  weakSpots?: MissedQuestion[];
  onNavigate: (view: AppView) => void;
  onShowToast: (msg: string) => void;
}

interface MentorMessage {
  id: string;
  role: 'mentor' | 'student';
  text: string;
  recommendedView?: AppView;
  recommendedLabel?: string;
  followUps?: string[];
}

const SMART_CHIPS: Array<{
  id: string;
  label: string;
  action: 'prompt' | 'refresh';
  icon: 'compass' | 'calendar' | 'target' | 'refresh';
}> = [
  {
    id: 'guide',
    label: 'Guide me on how to use this app',
    action: 'prompt',
    icon: 'compass',
  },
  {
    id: 'plan',
    label: 'Make my 2027 exam plan',
    action: 'prompt',
    icon: 'calendar',
  },
  {
    id: 'top5m',
    label: "Give me today's top 5-mark board question",
    action: 'prompt',
    icon: 'target',
  },
  {
    id: 'refresh',
    label: 'Fix / Refresh app data',
    action: 'refresh',
    icon: 'refresh',
  },
];

export function FloatingMentorWidget({
  board,
  classLevel,
  activeView,
  weakSpots = [],
  onNavigate,
  onShowToast,
}: FloatingMentorWidgetProps) {
  const session = getActiveAcademicSession();
  const { isOpen, setIsOpen, pendingPrompt, clearPendingPrompt } = useSaarthi();
  const [language, setLanguage] = useState<'hinglish' | 'english'>('hinglish');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [detectedError, setDetectedError] = useState<string>('');
  const [showWelcomeBubble, setShowWelcomeBubble] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SEEN_AI_WELCOME_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [welcomeDelayReady, setWelcomeDelayReady] = useState<boolean>(false);
  const [messages, setMessages] = useState<MentorMessage[]>([
    {
      id: 'welcome',
      role: 'mentor',
      text: `Namaste! I'm your Free 24/7 AI Study Mentor (${session} syllabus · ${board} ${classLevel}).\n\nTap any quick action below, ask an NCERT doubt in Simple English or Hinglish, or tap "Ask AI Mentor" inside any question card for a step-by-step board answer.`,
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastHandledPromptIdRef = useRef<number | null>(null);

  const dismissWelcomeBubble = useCallback(() => {
    setShowWelcomeBubble(false);
    try {
      localStorage.setItem(SEEN_AI_WELCOME_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (isOpen && showWelcomeBubble) {
      dismissWelcomeBubble();
    }
  }, [isOpen, showWelcomeBubble, dismissWelcomeBubble]);

  useEffect(() => {
    if (!showWelcomeBubble) return;
    const timer = window.setTimeout(() => {
      setWelcomeDelayReady(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [showWelcomeBubble]);

  const weakSpotSummary = useMemo(() => {
    return weakSpots
      .slice(0, 6)
      .map((w) => {
        const prefix = [w.subject, w.topic].filter(Boolean).join(' - ');
        const q = (w.question || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        return prefix ? `${prefix}: ${q}` : q;
      })
      .filter(Boolean);
  }, [weakSpots]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      const msg = e.message || '';
      if (msg.toLowerCase().includes('websocket') || msg.toLowerCase().includes('hmr')) return;
      if (msg) setDetectedError(msg.slice(0, 220));
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = String(e.reason?.message || e.reason || '');
      if (reason.toLowerCase().includes('websocket')) return;
      if (reason) setDetectedError(reason.slice(0, 220));
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, loading]);

  const sendMessage = useCallback(
    async (
      textOverride?: string,
      opts?: { questionContext?: string; subject?: string }
    ) => {
      const text = (textOverride ?? input).trim();
      if (!text && !detectedError && !opts?.questionContext) return;
      if (loading) return;

      const userMsg: MentorMessage = {
        id: `u-${Date.now()}`,
        role: 'student',
        text: text || 'Explain this question step-by-step',
      };
      setMessages((prev) => [...prev, userMsg]);
      if (!textOverride) setInput('');
      setLoading(true);

      try {
        const res = await studyApi.askMentor({
          message: text,
          language,
          board,
          classLevel,
          subject: opts?.subject || 'Science',
          activeView,
          weakSpots: weakSpotSummary,
          questionContext: opts?.questionContext,
          lastError: detectedError || undefined,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: res.reply,
            recommendedView: res.recommendedView,
            recommendedLabel: res.recommendedLabel,
            followUps: res.suggestedFollowUps,
          },
        ]);
        if (detectedError) setDetectedError('');
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Network hiccup — tap "Fix / Refresh app data" to recover without losing your XP or streak!';
        setDetectedError(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'mentor',
            text: `${msg} You can also tap "Fix / Refresh app data" below (your XP, streak, and vault stay 100% safe).`,
            recommendedView: 'papers',
            recommendedLabel: 'Open Sample Papers',
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [activeView, board, classLevel, detectedError, input, language, loading, weakSpotSummary]
  );

  useEffect(() => {
    if (!pendingPrompt || !pendingPrompt.autoSend) return;
    if (lastHandledPromptIdRef.current === pendingPrompt.id) return;
    if (loading) return;
    lastHandledPromptIdRef.current = pendingPrompt.id;
    const { message, questionContext, subject } = pendingPrompt;
    clearPendingPrompt();
    void sendMessage(message, { questionContext, subject });
  }, [pendingPrompt, clearPendingPrompt, loading, sendMessage]);

  const handleRefreshAppData = async () => {
    setDetectedError('');
    onShowToast('Refreshing syllabus & cached data (your XP & streak stay safe)...');
    try {
      sessionStorage.clear();
    } catch {
      // ignore storage restrictions
    }
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // ignore cache API errors
    }
    window.location.reload();
  };

  return (
    <div className="no-print fixed bottom-24 right-4 md:bottom-6 md:right-6 z-50 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="AI Study Mentor — Free 24/7 Doubt Solver"
          className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[72vh] rounded-3xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-900/20 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 text-white space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-display font-bold text-sm tracking-tight truncate">
                      AI Study Mentor
                    </p>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-[10px] font-bold text-emerald-100 whitespace-nowrap">
                      Free 24/7 Doubt Solver
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-100 truncate">
                    {board} · {classLevel} · Session {session}
                    {weakSpotSummary.length > 0
                      ? ` · ${weakSpotSummary.length} weak spot${weakSpotSummary.length === 1 ? '' : 's'}`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Study Mentor"
                className="p-1.5 rounded-xl hover:bg-white/20 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Language Toggle */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/20"
              role="group"
              aria-label="AI Study Mentor Language"
            >
              <button
                type="button"
                onClick={() => setLanguage('english')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  language === 'english'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                Simple English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hinglish')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  language === 'hinglish'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                Hinglish / Easy Hindi-English
              </button>
            </div>
          </div>

          {/* Error Recovery Banner */}
          {detectedError && (
            <div className="px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2 text-xs">
              <span className="text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 truncate">
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Glitch detected in workspace</span>
              </span>
              <button
                type="button"
                onClick={handleRefreshAppData}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh</span>
              </button>
            </div>
          )}

          {/* 4 One-Tap Smart Action Chips */}
          <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            <div className="grid grid-cols-2 gap-1.5">
              {SMART_CHIPS.map((chip) => {
                const Icon =
                  chip.icon === 'compass'
                    ? Compass
                    : chip.icon === 'calendar'
                      ? CalendarDays
                      : chip.icon === 'target'
                        ? Target
                        : RefreshCw;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      if (chip.action === 'refresh') {
                        void handleRefreshAppData();
                      } else {
                        void sendMessage(chip.label);
                      }
                    }}
                    disabled={loading && chip.action === 'prompt'}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left text-[11px] font-semibold leading-tight transition-colors cursor-pointer disabled:opacity-50 ${
                      chip.action === 'refresh'
                        ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="line-clamp-2">{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs sm:text-[13px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'student' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 whitespace-pre-line leading-relaxed ${
                    msg.role === 'student'
                      ? 'bg-indigo-600 text-white rounded-br-md'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-md'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.recommendedView && msg.recommendedLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(msg.recommendedView!);
                      setIsOpen(false);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    <span>{msg.recommendedLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {msg.followUps && msg.followUps.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.followUps.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => void sendMessage(f)}
                        className="text-left px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-indigo-400 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>AI Study Mentor is preparing your step-by-step answer...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Footer */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'hinglish'
                    ? 'Doubt poocho ya 5-mark question mango...'
                    : 'Ask an NCERT doubt or study plan...'
                }
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message to AI Study Mentor"
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <p className="text-[10px] text-center text-slate-500 dark:text-slate-400">
              Free 24/7 Doubt Solver · Session {session} NCERT Aware · XP &amp; streak preserved
            </p>
          </div>
        </div>
      )}

      {/* First-Visit Speech Bubble right above floating button (shown after 3s delay) */}
      {!isOpen && showWelcomeBubble && welcomeDelayReady && (
        <div
          role="status"
          className="relative max-w-[270px] sm:max-w-[290px] rounded-2xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xl shadow-indigo-900/15 px-4 py-3 pr-8 text-xs sm:text-[13px] leading-snug"
        >
          <button
            type="button"
            onClick={dismissWelcomeBubble}
            aria-label="Dismiss welcome tip"
            className="absolute top-2 right-2 w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer text-base leading-none"
          >
            ×
          </button>
          <button
            type="button"
            onClick={() => {
              dismissWelcomeBubble();
              setIsOpen(true);
            }}
            className="text-left cursor-pointer"
          >
            <span className="font-medium">
              👋 Stuck on a question or confused where to start? Tap me for instant help!
            </span>
          </button>
          <span
            aria-hidden="true"
            className="absolute -bottom-2 right-8 w-4 h-4 rotate-45 bg-white dark:bg-slate-900 border-r border-b border-indigo-200 dark:border-indigo-700"
          />
        </div>
      )}

      {/* Bright Gradient Floating Pill Button */}
      <button
        type="button"
        onClick={() => {
          dismissWelcomeBubble();
          setIsOpen(!isOpen);
        }}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:from-indigo-700 hover:via-violet-700 hover:to-fuchsia-700 text-white font-display font-bold text-xs sm:text-sm shadow-xl shadow-violet-900/35 ring-2 ring-white/90 dark:ring-slate-900 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
        aria-label={isOpen ? 'Close AI Study Mentor' : 'Ask AI Mentor — Free 24/7 Doubt Solver'}
      >
        <span aria-hidden="true">✨</span>
        <span>Ask AI Mentor</span>
        {detectedError && (
          <span className="ml-0.5 text-[10px] font-bold bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full">
            Fix
          </span>
        )}
      </button>
    </div>
  );
}
