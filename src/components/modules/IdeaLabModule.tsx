import React, { useState } from 'react';
import { ArrowRight, Lightbulb, Loader2, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { runBrainstorm } from '../../services/aiClient';
import type { BrainstormResult } from '../../types/essaycraft';

export const IdeaLabModule: React.FC = () => {
  const { language, brainstorms, saveBrainstorm, setPendingOutlineTopic, setActiveModule, showToast } =
    useWorkspace();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState<BrainstormResult | null>(brainstorms[0] || null);

  const runSpark = async () => {
    if (topic.trim().length < 2) {
      setError('Enter a starting idea or theme.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await runBrainstorm({ topic: topic.trim(), language });
      saveBrainstorm(res);
      setActive(res);
      showToast('Generated brainstorming blueprint');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Brainstorming failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSpark();
  };

  const sendToOutline = (selectedTopic: string) => {
    setPendingOutlineTopic(selectedTopic);
    setActiveModule('outline');
    showToast('Loaded topic into Outline Studio');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Idea Lab &amp; Brainstorming Studio
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Explore fresh angles, research questions, thesis candidates, and concept relationships — then convert directly to an outline.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4"
      >
        <input
          type="text"
          aria-label="Brainstorm seed topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g., Remote work and city planning"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4" />}
          <span>{loading ? 'Brainstorming...' : 'Spark Ideas'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <span>{error}</span>
          {topic.trim().length >= 2 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void runSpark()}
              className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {active ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              {active.seedTopic}
            </h2>
            <button
              type="button"
              onClick={() => sendToOutline(active.seedTopic)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500"
            >
              <span>Convert to Essay Outline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Alternative Essay Topics</h3>
              <ul className="space-y-2">
                {active.alternativeTopics.map((t, i) => (
                  <li key={i} className="flex items-start justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <span>{t}</span>
                    <button
                      type="button"
                      onClick={() => sendToOutline(t)}
                      className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline shrink-0"
                    >
                      Outline
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Thesis Statement Ideas</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {active.thesisIdeas.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Research Questions</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {active.researchQuestions.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Creative Perspectives</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {active.creativePerspectives.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Potential Arguments</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {active.arguments.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Counterarguments</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {active.counterarguments.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Concept Relationships</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {active.conceptRelationships.map((r, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-700 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">{r.from}</strong>{' '}
                  <span className="text-cyan-600 dark:text-cyan-400">{r.relation}</span>{' '}
                  <strong className="text-slate-900 dark:text-white">{r.to}</strong>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
              Keywords: {active.keywords.join(' · ')}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">Suggested structure:</strong> {active.suggestedStructure}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 text-center">
          <Lightbulb className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Enter a topic above to expand perspectives and thesis ideas.</p>
        </div>
      )}
    </div>
  );
};
