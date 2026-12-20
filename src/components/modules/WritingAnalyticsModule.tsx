import React, { useState } from 'react';
import { BarChart3, Loader2, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { analyzeWriting } from '../../services/aiClient';
import { CITATION_STYLES, type CitationStyle, type WritingAnalysisResult } from '../../types/essaycraft';
import { htmlToPlainText } from '../../utils/exporters';

export const WritingAnalyticsModule: React.FC = () => {
  const { language, documents, showToast } = useWorkspace();
  const [text, setText] = useState('');
  const [thesis, setThesis] = useState('');
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WritingAnalysisResult | null>(null);

  const loadFromDraft = (id: string) => {
    const found = documents.find((d) => d.id === id);
    if (found) {
      setText(htmlToPlainText(found.contentHtml));
      setCitationStyle(found.citationStyle);
      showToast(`Loaded "${found.title}"`);
    }
  };

  const runAnalyze = async () => {
    if (text.trim().length < 15) {
      setError('Paste at least 15 characters of writing to review.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await analyzeWriting({
        text: text.trim(),
        thesis: thesis.trim(),
        citationStyle,
        language,
      });
      setResult(data);
      showToast('Writing analysis ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze writing.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalyze();
  };

  const severityStyle: Record<'high' | 'medium' | 'low', string> = {
    high: 'text-red-600 dark:text-red-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-cyan-600 dark:text-cyan-400',
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Writing Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Review grammar, clarity, flow, repetition, thesis alignment, evidence gaps, and citations.
          Feedback is an educational AI estimate — never an official grade or guaranteed plagiarism/AI-detection check.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleAnalyze(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="analyze-text" className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Draft Text
          </label>
          {documents.filter((d) => !d.trashed).length > 0 && (
            <select
              aria-label="Import from saved draft"
              defaultValue=""
              onChange={(e) => { if (e.target.value) loadFromDraft(e.target.value); }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1 text-xs"
            >
              <option value="">Import saved draft...</option>
              {documents.filter((d) => !d.trashed).map((d) => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
          )}
        </div>
        <textarea
          id="analyze-text"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your essay paragraphs to receive explained revision suggestions..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="analyze-thesis" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Stated Thesis (optional — checks alignment)
            </label>
            <input
              id="analyze-thesis"
              type="text"
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              placeholder="Paste your thesis statement..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="analyze-cite" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Citation Style
            </label>
            <select
              id="analyze-cite"
              value={citationStyle}
              onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            >
              {CITATION_STYLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{error}</span>
            {text.trim().length >= 15 && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void runAnalyze()}
                className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
            <span>{loading ? 'Reviewing Draft...' : 'Analyze Writing'}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">{result.estimatedRubricNote}</p>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{result.summary}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong>Readability &amp; style:</strong> {result.readabilityNote}
            </p>
            {result.strengths.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">Strengths</h3>
                <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                  {result.strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Explained Suggestions ({result.issues.length})
            </h3>
            {result.issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">{issue.category}</span>
                  <span className={`font-medium capitalize ${severityStyle[issue.severity]}`}>
                    {issue.severity} priority
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">“{issue.excerpt}”</p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  <strong>Why:</strong> {issue.explanation}
                </p>
                <p className="text-sm text-cyan-700 dark:text-cyan-300">
                  <strong>Suggested revision:</strong> {issue.suggestion}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
