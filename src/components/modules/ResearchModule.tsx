import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ExternalLink, Loader2, RefreshCw, Search } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { runDeepResearch } from '../../services/aiClient';
import { CITATION_STYLES, type CitationStyle, type ResearchReport } from '../../types/essaycraft';
import { formatCitation } from '../../utils/citations';
import { getSafeHttpUrl } from '../../utils/safeUrl';
import { MarkdownRenderer } from '../MarkdownRenderer';

export const ResearchModule: React.FC = () => {
  const {
    language,
    researchReports,
    saveResearchReport,
    pendingPrompt,
    setPendingPrompt,
    pendingAutoSubmit,
    setPendingAutoSubmit,
    setPendingOutlineTopic,
    setActiveModule,
    showToast,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [depth, setDepth] = useState<'concise' | 'comprehensive'>('comprehensive');
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedReport, setSelectedReport] = useState<ResearchReport | null>(
    researchReports[0] || null
  );
  const autoSubmittedRef = useRef<string | null>(null);

  const runResearch = useCallback(async (targetQuery: string) => {
    const trimmed = targetQuery.trim();
    if (trimmed.length < 3) {
      setError('Please enter a research question (at least 3 characters).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const report = await runDeepResearch({ query: trimmed, language, depth });
      saveResearchReport(report);
      setSelectedReport(report);
      showToast(
        report.searchPerformed
          ? `Found ${report.sources.length} grounded web sources`
          : 'Research completed (no live search sources returned)'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research request failed.');
    } finally {
      setLoading(false);
    }
  }, [depth, language, saveResearchReport, showToast]);

  useEffect(() => {
    if (pendingPrompt) {
      const next = pendingPrompt;
      const shouldSubmit = pendingAutoSubmit;
      setQuery(next);
      setPendingPrompt(null);
      setPendingAutoSubmit(false);
      if (shouldSubmit && autoSubmittedRef.current !== next) {
        autoSubmittedRef.current = next;
        void runResearch(next);
      }
    }
  }, [pendingPrompt, pendingAutoSubmit, setPendingPrompt, setPendingAutoSubmit, runResearch]);

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runResearch(query);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Deep Research Engine
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Generate source-grounded academic briefings using live web search. Missing metadata is never invented.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleResearch(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-4"
      >
        <label htmlFor="research-query" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
          Research Question
        </label>
        <textarea
          id="research-query"
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g., What empirical evidence examines four-day workweeks and employee productivity?"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
        />

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{error}</span>
            {query.trim().length >= 3 && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void runResearch(query)}
                className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <select
              aria-label="Research depth"
              value={depth}
              onChange={(e) => setDepth(e.target.value as 'concise' | 'comprehensive')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="comprehensive">Comprehensive Briefing</option>
              <option value="concise">Concise Summary</option>
            </select>
            <select
              aria-label="Citation preview style"
              value={citationStyle}
              onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
            >
              {CITATION_STYLES.map((c) => (
                <option key={c} value={c}>{c} Citations</option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{loading ? 'Researching...' : 'Run Research'}</span>
          </button>
        </div>
      </form>

      {selectedReport ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedReport.searchPerformed
                      ? `Live search returned ${selectedReport.sources.length} source(s)`
                      : 'Live search returned no verifiable external links — treat summary as unverified'}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                    {selectedReport.query}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingOutlineTopic(selectedReport.query);
                    setActiveModule('outline');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Build Outline
                </button>
              </div>

              {selectedReport.subtopics.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Subtopics Identified</h3>
                  <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                    {selectedReport.subtopics.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Executive Summary</h3>
                <MarkdownRenderer content={selectedReport.summary} />
              </div>

              {selectedReport.comparativeFindings && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Comparative Findings</h3>
                  <MarkdownRenderer content={selectedReport.comparativeFindings} />
                </div>
              )}

              {selectedReport.contradictions && (
                <div>
                  <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-300 mb-2">Contradictions &amp; Debates</h3>
                  <MarkdownRenderer content={selectedReport.contradictions} />
                </div>
              )}

              {selectedReport.limitations && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Limitations &amp; Uncertainty</h3>
                  <MarkdownRenderer content={selectedReport.limitations} />
                </div>
              )}

              {selectedReport.furtherResearch.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Further Research Directions</h3>
                  <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                    {selectedReport.furtherResearch.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Sources Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Retrieved Sources ({selectedReport.sources.length})
              </h3>
              {selectedReport.sources.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  No grounded web links were returned for this query. Always verify claims manually using library databases.
                </p>
              ) : (
                <ul className="space-y-3">
                  {selectedReport.sources.map((src, idx) => {
                    const safe = getSafeHttpUrl(src.url);
                    if (!safe) return null;
                    const citation = formatCitation(
                      {
                        id: String(idx),
                        title: src.title,
                        author: src.author || '',
                        year: src.publishedDate || '',
                        publisher: src.publisher || '',
                        url: safe,
                      },
                      citationStyle
                    );
                    return (
                      <li key={safe} className="pb-3 border-b last:border-b-0 border-slate-200 dark:border-slate-800">
                        <a
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-start gap-1.5 text-sm font-medium text-cyan-700 dark:text-cyan-300 hover:underline"
                        >
                          <span>{src.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1" />
                        </a>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {src.publisher || 'Web source'}{src.publishedDate ? ` · ${src.publishedDate}` : ''}
                        </p>
                        <p className="mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 break-words">
                          {citation}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {researchReports.length > 1 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Past Briefings</h3>
                <ul className="space-y-1">
                  {researchReports.slice(0, 6).map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedReport(r)}
                        className={`w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          selectedReport.id === r.id
                            ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {r.query}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 text-center px-6">
          <Search className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enter a research question to synthesize subtopics, compare findings, and inspect grounded links.
          </p>
        </div>
      )}
    </div>
  );
};
