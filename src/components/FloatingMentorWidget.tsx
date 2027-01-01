import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { studyApi } from '../services/api';
import type { AppView } from '../types/study';
import { getActiveAcademicSession } from '../utils/academicEngine';

interface FloatingMentorWidgetProps {
  board: string;
  classLevel: string;
  activeView: AppView;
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

export function FloatingMentorWidget({
  board,
  classLevel,
  activeView,
  onNavigate,
  onShowToast,
}: FloatingMentorWidgetProps) {
  const session = getActiveAcademicSession();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<'hinglish' | 'english'>('hinglish');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [detectedError, setDetectedError] = useState<string>('');
  const [messages, setMessages] = useState<MentorMessage[]>([
    {
      id: 'welcome',
      role: 'mentor',
      text: `Hi! I'm your 24/7 AI Study Mentor (${session} syllabus). Confused what to study next, need an NCERT concept explained in simple English/Hinglish, or hit a glitch? Ask me anytime!`,
      followUps: [
        'Which feature should I use next for my exam?',
        'Explain Ohm’s Law in simple Hinglish',
        'How to score 95%+ in 80-mark papers?',
      ],
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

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
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text && !detectedError) return;
    if (loading) return;

    const userMsg: MentorMessage = {
      id: `u-${Date.now()}`,
      role: 'student',
      text: text || 'Help me fix the error I just saw',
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
        subject: 'Science',
        activeView,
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
          : 'Network hiccup — tap Auto-Fix & Reload to recover instantly!';
      setDetectedError(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'mentor',
          text: `${msg} You can also jump straight to Sample Papers or tap Auto-Fix & Reload below.`,
          recommendedView: 'papers',
          recommendedLabel: 'Open Sample Papers',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoFix = () => {
    setDetectedError('');
    onShowToast('Running Auto-Fix & reloading workspace...');
    try {
      sessionStorage.clear();
    } catch {
      // ignore storage quota errors
    }
    window.location.reload();
  };

  return (
    <div className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col items-end gap-2.5">
      {open && (
        <div
          role="dialog"
          aria-label="24/7 AI Study Mentor"
          className="w-[calc(100vw-2rem)] sm:w-[370px] max-h-[75vh] rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-indigo-600 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm truncate">
                  24/7 AI Study Mentor
                </p>
                <p className="text-[11px] text-indigo-100 truncate">
                  {board} · {classLevel} · {session} Guide
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'hinglish' ? 'english' : 'hinglish'))}
                className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer"
                title="Switch English / Hinglish"
              >
                {language === 'hinglish' ? 'Hinglish' : 'English'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Mentor"
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Auto-fix alert banner if any error caught */}
          {detectedError && (
            <div className="px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2 text-xs">
              <span className="text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 truncate">
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Glitch detected!</span>
              </span>
              <button
                type="button"
                onClick={handleAutoFix}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Auto-Fix & Reload</span>
              </button>
            </div>
          )}

          {/* Chat body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs sm:text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'student' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 whitespace-pre-line leading-relaxed ${
                    msg.role === 'student'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.recommendedView && msg.recommendedLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(msg.recommendedView!);
                      setOpen(false);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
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
                        onClick={() => sendMessage(f)}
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
              <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>Mentor is thinking...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input + Auto-Fix footer */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'hinglish'
                    ? 'Doubt poocho ya next step pucho...'
                    : 'Ask an NCERT doubt or study tip...'
                }
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
              <span>Free 24/7 NCERT & App Guide</span>
              <button
                type="button"
                onClick={handleAutoFix}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Auto-Fix & Reload</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-indigo-600/30 transition-transform active:scale-95 cursor-pointer"
        aria-label="Open 24/7 AI Study Mentor"
      >
        <Sparkles className="w-4 h-4" />
        <span className="hidden sm:inline">AI Study Mentor</span>
        {detectedError && (
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
