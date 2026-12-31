import {
  BookOpenCheck,
  FolderKanban,
  Home,
  LayoutGrid,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { AppView } from '../types/study';

interface TopNavProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  isSignedIn: boolean;
  onOpenAuth: () => void;
}

const APP_LINKS: { id: AppView; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'generator', label: 'Generator' },
  { id: 'practice', label: 'Practice' },
  { id: 'papers', label: 'Sample Papers' },
  { id: 'vault', label: 'Study Vault' },
];

export function TopNav({ view, onNavigate, isSignedIn, onOpenAuth }: TopNavProps) {
  const isLanding = view === 'landing';

  return (
    <>
      <header className="sticky top-0 z-40 h-14 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 no-print">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate(isLanding ? 'landing' : 'dashboard')}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            Student Partner
          </button>

          {isLanding ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              <a
                href="#live-demo"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
              >
                Live Demo
              </a>
              <a
                href="#features"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
              >
                Features
              </a>
              <a
                href="#pricing"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
              >
                Pricing
              </a>
              <a
                href="#faq"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
              >
                FAQ
              </a>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              {APP_LINKS.map((item) => {
                const active =
                  view === item.id ||
                  (item.id === 'generator' && (view === 'cheatsheet' || view === 'mock')) ||
                  (item.id === 'practice' && view === 'coach');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                        : 'hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-indigo-600 dark:bg-indigo-400" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="shrink-0">
            {isLanding ? (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                Start Studying
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                {isSignedIn ? 'Account' : 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </header>

      {!isLanding && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 no-print"
        >
          <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
            {[
              { id: 'dashboard' as AppView, label: 'Home', Icon: Home },
              { id: 'generator' as AppView, label: 'Generate', Icon: Sparkles },
              { id: 'practice' as AppView, label: 'Practice', Icon: Zap },
              { id: 'papers' as AppView, label: 'Papers', Icon: BookOpenCheck },
              { id: 'vault' as AppView, label: 'Vault', Icon: FolderKanban },
            ].map(({ id, label, Icon }) => {
              const active =
                view === id ||
                (id === 'generator' && (view === 'cheatsheet' || view === 'mock')) ||
                (id === 'practice' && view === 'coach');
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                  <span className="text-[10px] font-medium leading-none">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}

export function WorkspaceQuickBar({
  xp,
  streakDays,
  isPro,
  isDark,
  onToggleDark,
  onOpenPro,
  onBackToLanding,
  classLevel,
  board,
}: {
  xp: number;
  streakDays: number;
  isPro: boolean;
  isDark: boolean;
  onToggleDark: () => void;
  onOpenPro: () => void;
  onBackToLanding: () => void;
  classLevel: string;
  board: string;
}) {
  return (
    <div className="border-b border-slate-200/70 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/50 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Overview</span>
          </button>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {classLevel} · {board}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
            {streakDays}d streak
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
            {xp} XP
          </span>
          <button
            type="button"
            onClick={onToggleDark}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-xs font-medium"
          >
            {isDark ? 'Light Mode' : 'Eye-Care Dark'}
          </button>
          {!isPro ? (
            <button
              type="button"
              onClick={onOpenPro}
              className="px-3 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-xs font-semibold"
            >
              Exam Pass (₹99)
            </button>
          ) : (
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Pro Active
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
