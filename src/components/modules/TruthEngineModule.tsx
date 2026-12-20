import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { verifyClaims } from '../../services/aiClient';
import type { VerificationClaim, VerificationStatus } from '../../types/essaycraft';
import { getSafeHttpUrl } from '../../utils/safeUrl';

const STATUS_META: Record<
  VerificationStatus,
  { color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  'Supported by evidence': { color: 'text-emerald-600 dark:text-emerald-400', icon: CheckCircle2 },
  'Partially supported': { color: 'text-amber-600 dark:text-amber-400', icon: AlertTriangle },
  Contradicted: { color: 'text-red-600 dark:text-red-400', icon: XCircle },
  'Insufficient evidence': { color: 'text-slate-500 dark:text-slate-400', icon: HelpCircle },
  'Not independently checked': { color: 'text-slate-500 dark:text-slate-400', icon: HelpCircle },
};

export const TruthEngineModule: React.FC = () => {
  const {
    language,
    verifications,
    saveVerifications,
    pendingPrompt,
    setPendingPrompt,
    pendingAutoSubmit,
    setPendingAutoSubmit,
    showToast,
  } = useWorkspace();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<VerificationClaim[]>(verifications.slice(0, 8));
  const [searchUsed, setSearchUsed] = useState<boolean | null>(null);
  const autoSubmittedRef = useRef<string | null>(null);

  const runVerify = useCallback(async (inputText: string) => {
    const trimmed = inputText.trim();
    if (trimmed.length < 5) {
      setError('Paste a factual claim, paragraph, or draft excerpt to verify.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await verifyClaims({ text: trimmed, language });
      setResults(data.claims);
      setSearchUsed(data.searchPerformed);
      if (data.claims.length > 0) saveVerifications(data.claims);
      showToast(`Analyzed ${data.claims.length} claim(s)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setLoading(false);
    }
  }, [language, saveVerifications, showToast]);

  useEffect(() => {
    if (pendingPrompt) {
      const next = pendingPrompt;
      const shouldSubmit = pendingAutoSubmit;
      setText(next);
      setPendingPrompt(null);
      setPendingAutoSubmit(false);
      if (shouldSubmit && autoSubmittedRef.current !== next) {
        autoSubmittedRef.current = next;
        void runVerify(next);
      }
    }
  }, [pendingPrompt, pendingAutoSubmit, setPendingPrompt, setPendingAutoSubmit, runVerify]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    await runVerify(text);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Truth Engine
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Extract factual claims, separate facts from opinions, and compare claims against retrieved search sources.
          No fabricated confidence percentages are ever displayed.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleVerify(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-4"
      >
        <label htmlFor="truth-input" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
          Claims, Essay Paragraph, or Research Notes
        </label>
        <textarea
          id="truth-input"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste factual statements or an essay paragraph to check..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
        />

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{error}</span>
            {text.trim().length >= 5 && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void runVerify(text)}
                className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            AI verification assists review; always confirm critical facts with primary sources.
          </span>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{loading ? 'Checking Claims...' : 'Verify Claims'}</span>
          </button>
        </div>
      </form>

      {searchUsed === false && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          Live web research returned no external links for this check, so claims could not be independently verified online.
        </div>
      )}

      {results.length > 0 ? (
        <div className="space-y-4">
          {results.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META['Not independently checked'];
            const Icon = meta.icon;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.color}`}>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.status}</span>
                  </div>
                  <span className="text-xs text-slate-400 capitalize">
                    {item.claimType} · {new Date(item.checkedAt).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                  “{item.claim}”
                </p>

                {item.outdatedWarning && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Potentially outdated: {item.outdatedWarning}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Evidence Summary</p>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{item.evidenceSummary || 'No external evidence retrieved.'}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Explanation</p>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{item.explanation}</p>
                  </div>
                </div>

                {item.suggestedCorrection && (
                  <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/5 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <strong>Suggested phrasing:</strong> {item.suggestedCorrection}
                  </div>
                )}

                {item.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.sources.map((src) => {
                      const safe = getSafeHttpUrl(src.url);
                      if (!safe) return null;
                      return (
                        <a
                          key={safe}
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-cyan-700 dark:text-cyan-300 hover:border-cyan-500/40"
                        >
                          <span className="truncate max-w-[200px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 text-center px-6">
          <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Submit text above to inspect factual claims, evidence links, and suggested corrections.
          </p>
        </div>
      )}
    </div>
  );
};
