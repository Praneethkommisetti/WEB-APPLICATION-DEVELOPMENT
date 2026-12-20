import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAdminMetrics, fetchHealth } from '../../services/aiClient';

export const AdminModule: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [health, setHealth] = useState<{
    status: string;
    model: string;
    geminiConfigured: boolean;
    firebaseProjectId: string;
    uptimeSeconds: number;
  } | null>(null);
  const [metrics, setMetrics] = useState<{
    authorizedByEnv: boolean;
    usage: {
      totalApiRequests: number;
      aiRequests: number;
      aiErrors: number;
      lastError: { time: string; route: string; message: string } | null;
    };
  } | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const h = await fetchHealth();
      setHealth(h);
      if (user) {
        try {
          const m = await fetchAdminMetrics();
          setMetrics(m);
        } catch {
          setMetrics(null);
        }
      } else {
        setMetrics(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch service status.');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const authorized = isAdmin || Boolean(metrics?.authorizedByEnv);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            System Status &amp; Admin
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live service configuration and aggregate server request metrics. Private user documents are never displayed here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {!authorized && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            Administrator role required for detailed error reports. Roles are validated strictly via the Firestore
            <code className="mx-1 font-mono">/admins/{'{uid}'}</code> registry or server-side <code className="font-mono">ADMIN_EMAILS</code>.
          </div>
        </div>
      )}

      {health && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Gemini Backend</p>
            <p className={`mt-1 text-base font-semibold ${health.geminiConfigured ? 'text-emerald-500' : 'text-amber-500'}`}>
              {health.geminiConfigured ? 'Configured' : 'Key Missing'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Model</p>
            <p className="mt-1 text-base font-mono font-semibold text-slate-900 dark:text-white">{health.model}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Firebase Project</p>
            <p className="mt-1 text-sm font-mono font-semibold text-slate-900 dark:text-white truncate">{health.firebaseProjectId || 'Unset'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Server Uptime</p>
            <p className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{health.uptimeSeconds}s</p>
          </div>
        </div>
      )}

      {metrics && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Aggregate Runtime Usage</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">Total API Requests</p>
              <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{metrics.usage.totalApiRequests}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">AI Requests</p>
              <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{metrics.usage.aiRequests}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">AI Errors</p>
              <p className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{metrics.usage.aiErrors}</p>
            </div>
          </div>

          {authorized && metrics.usage.lastError && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <p className="font-semibold text-red-500">Most Recent Server Error</p>
              <p className="mt-1 font-mono text-slate-500 dark:text-slate-400">
                {metrics.usage.lastError.time} · {metrics.usage.lastError.route} · {metrics.usage.lastError.message}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
