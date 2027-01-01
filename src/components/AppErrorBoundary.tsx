import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected display glitch detected.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[Auto-Fix ErrorBoundary]', error, info.componentStack);
  }

  handleAutoFix = () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <div className="max-w-md w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center space-y-4 shadow-xl">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-display font-bold text-xl">
              Quick Auto-Fix Ready
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Something hiccuped while loading this screen, but your XP, streak, and saved notes
              are safe in your browser.
            </p>
            <p className="text-xs font-mono text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 rounded-xl px-3 py-2 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleAutoFix}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Auto-Fix & Reload</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
