import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  compact?: boolean;
  resetKey?: string;
  onReset?: () => void;
}

async function clearCachesAndReload(resetWorkspace: boolean) {
  try {
    if (resetWorkspace) {
      localStorage.removeItem('essaycraft_workspace_v1');
      localStorage.removeItem('essaycraft_in_workspace');
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n).catch(() => false)));
    }
  } catch {
    // Ignore storage cleanup restrictions
  }
  window.location.href = '/';
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error) {
    console.error('EssayCraft ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.compact) {
        return (
          <div className="my-6 mx-auto max-w-lg rounded-2xl border border-amber-500/30 bg-white dark:bg-[#0E1424] p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              This module encountered an issue
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 break-words">
              {this.state.message.slice(0, 220)}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onReset?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry View
              </button>
              <button
                type="button"
                onClick={() => void clearCachesAndReload(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload App
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080B14] text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#0E1424] p-7 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold">EssayCraft AI Recovery</h1>
            <p className="mt-2 text-sm text-slate-400 break-words">
              {this.state.message.slice(0, 260)}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                Reload Application
              </button>
              <button
                type="button"
                onClick={() => void clearCachesAndReload(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
                Reset View &amp; Cache
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
