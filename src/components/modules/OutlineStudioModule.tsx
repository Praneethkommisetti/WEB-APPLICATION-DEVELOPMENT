import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { generateEssayOutline, type OutlineRequestInput } from '../../services/aiClient';
import {
  ACADEMIC_LEVELS,
  CITATION_STYLES,
  ESSAY_TYPES,
  SUPPORTED_LANGUAGES,
  WRITING_TONES,
  type AcademicLevel,
  type CitationStyle,
  type EssayOutline,
  type EssayType,
  type SupportedLanguage,
  type WritingTone,
} from '../../types/essaycraft';
import { normalizeSectionAllocations } from '../../utils/wordAllocation';
import {
  exportAsDocx,
  exportAsMarkdown,
  exportAsPdf,
  exportAsPlainText,
  outlineToMarkdown,
} from '../../utils/exporters';

export const OutlineStudioModule: React.FC = () => {
  const {
    language,
    outlines,
    activeOutlineId,
    setActiveOutlineId,
    saveOutline,
    deleteOutline,
    createDocumentFromOutline,
    pendingOutlineTopic,
    setPendingOutlineTopic,
    showToast,
  } = useWorkspace();

  const [topic, setTopic] = useState('');
  const [wordLimit, setWordLimit] = useState(1200);
  const [essayType, setEssayType] = useState<EssayType>('Argumentative');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>('Undergraduate');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(language);
  const [tone, setTone] = useState<WritingTone>('Academic & Formal');
  const [bodyCount, setBodyCount] = useState(3);
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState('');
  const [lastRequest, setLastRequest] = useState<OutlineRequestInput | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (pendingOutlineTopic) {
      setTopic(pendingOutlineTopic);
      setPendingOutlineTopic(null);
    }
  }, [pendingOutlineTopic, setPendingOutlineTopic]);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isGenerating]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeOutline: EssayOutline | null =
    outlines.find((o) => o.id === activeOutlineId) || outlines[0] || null;

  const runOutlineGeneration = async (payload: OutlineRequestInput) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45_000);
    const clearTimer = () => window.clearTimeout(timeoutId);
    controller.signal.addEventListener('abort', clearTimer, { once: true });

    setLastRequest(payload);
    setError('');
    setProgressStage('Structuring essay arguments and word budget...');
    setElapsedSeconds(0);
    setIsGenerating(true);

    try {
      const outline = await generateEssayOutline(payload, {
        signal: controller.signal,
        onProgress: (stage) => {
          setProgressStage(stage);
        },
      });
      saveOutline(outline);
      showToast(`Outline generated — exact sum ${outline.wordLimit.toLocaleString()} words`);
    } catch (err) {
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (timedOut) {
        setError('Outline generation timed out after 45 seconds. Please try again.');
        return;
      }
      if (isAbort) {
        showToast('Outline generation cancelled.');
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate outline right now. Please try again.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      controller.signal.removeEventListener('abort', clearTimer);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
      setProgressStage('');
    }
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedLimit = Math.round(Number(wordLimit));
    const normalizedBodies = Math.min(10, Math.max(1, Math.round(Number(bodyCount) || 3)));

    if (topic.trim().length < 3) {
      setError('Please enter a descriptive essay topic (at least 3 characters).');
      return;
    }
    if (!Number.isFinite(normalizedLimit) || normalizedLimit < 150 || normalizedLimit > 20000) {
      setError('Please choose a word limit between 150 and 20,000.');
      return;
    }

    await runOutlineGeneration({
      topic: topic.trim(),
      wordLimit: normalizedLimit,
      essayType,
      academicLevel,
      language: preferredLanguage,
      tone,
      bodyParagraphCount: normalizedBodies,
      citationStyle,
      additionalInstructions: additionalInstructions.trim(),
    });
  };

  const handleMoveSection = (index: number, dir: -1 | 1) => {
    if (!activeOutline) return;
    const target = index + dir;
    if (target < 0 || target >= activeOutline.sections.length) return;
    const nextSections = [...activeOutline.sections];
    const [moved] = nextSections.splice(index, 1);
    nextSections.splice(target, 0, moved);
    saveOutline({ ...activeOutline, sections: nextSections, updatedAt: new Date().toISOString() });
  };

  const handleUpdateSectionWordTarget = (index: number, value: number) => {
    if (!activeOutline) return;
    const next = activeOutline.sections.map((s, i) =>
      i === index ? { ...s, allocatedWords: Math.max(10, Math.round(value || 10)) } : s
    );
    saveOutline({ ...activeOutline, sections: next, updatedAt: new Date().toISOString() });
  };

  const handleRebalance = () => {
    if (!activeOutline) return;
    const balanced = normalizeSectionAllocations(activeOutline.sections, activeOutline.wordLimit);
    saveOutline({ ...activeOutline, sections: balanced, updatedAt: new Date().toISOString() });
    showToast(`Rebalanced sections to exactly ${activeOutline.wordLimit} words`);
  };

  const handleDeleteSection = (index: number) => {
    if (!activeOutline || activeOutline.sections.length <= 2) return;
    const remaining = activeOutline.sections.filter((_, i) => i !== index);
    const rebalanced = normalizeSectionAllocations(remaining, activeOutline.wordLimit);
    saveOutline({ ...activeOutline, sections: rebalanced, updatedAt: new Date().toISOString() });
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('Clipboard permission blocked.');
    }
  };

  const exportSections = (outline: EssayOutline) => [
    { heading: 'Topic Overview & Objective', body: `${outline.topicExplanation}\n\nObjective: ${outline.essayObjective}` },
    { heading: 'Core Thesis Statement', body: outline.thesisStatement },
    ...outline.sections.map((s) => ({
      heading: `${s.heading} (${s.allocatedWords} words)`,
      body: [
        `Main Argument: ${s.mainArgument}`,
        s.supportingPoints.length ? `Supporting Points:\n- ${s.supportingPoints.join('\n- ')}` : '',
        s.suggestedEvidence.length ? `Suggested Evidence:\n- ${s.suggestedEvidence.join('\n- ')}` : '',
        s.examples.length ? `Examples:\n- ${s.examples.join('\n- ')}` : '',
        s.counterargument ? `Counterargument: ${s.counterargument}` : '',
        s.rebuttal ? `Rebuttal: ${s.rebuttal}` : '',
        s.transitionSentence ? `Transition: ${s.transitionSentence}` : '',
        `Why It Matters: ${s.whyImportant}`,
        `How to Develop Independently: ${s.howToDevelop}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
    })),
    { heading: 'Final Takeaway', body: outline.conclusionTakeaway },
  ];

  const sectionSum = activeOutline
    ? activeOutline.sections.reduce((acc, s) => acc + s.allocatedWords, 0)
    : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Essay Outline Studio
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Generate structured academic outlines whose section word counts add up strictly to your target limit.
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 sm:p-6 space-y-5"
      >
        <div>
          <label htmlFor="outline-topic" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
            Essay Topic or Research Question
          </label>
          <textarea
            id="outline-topic"
            rows={2}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., How do urban green spaces affect mental well-being and climate resilience in dense cities?"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="outline-words" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Word Limit
            </label>
            <input
              id="outline-words"
              type="number"
              min={150}
              max={20000}
              value={wordLimit}
              onChange={(e) => setWordLimit(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="outline-type" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Essay Type
            </label>
            <select
              id="outline-type"
              value={essayType}
              onChange={(e) => setEssayType(e.target.value as EssayType)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {ESSAY_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="outline-level" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Academic Level
            </label>
            <select
              id="outline-level"
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {ACADEMIC_LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="outline-bodies" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Body Paragraphs
            </label>
            <input
              id="outline-bodies"
              type="number"
              min={1}
              max={10}
              value={bodyCount}
              onChange={(e) => setBodyCount(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="outline-tone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Writing Tone
            </label>
            <select
              id="outline-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value as WritingTone)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {WRITING_TONES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="outline-citation" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Citation Style
            </label>
            <select
              id="outline-citation"
              value={citationStyle}
              onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {CITATION_STYLES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="outline-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Language
            </label>
            <select
              id="outline-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="outline-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Additional Instructions
            </label>
            <input
              id="outline-notes"
              type="text"
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="Optional rubric requirements, key readings, or focus areas..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {isGenerating && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-violet-700 dark:text-violet-200 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{progressStage || 'Generating structured essay outline...'}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-violet-600 dark:text-violet-300">
                  {elapsedSeconds}s elapsed
                </span>
                <button
                  type="button"
                  onClick={handleCancelGeneration}
                  className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 px-2 py-1 text-[11px] font-medium text-violet-700 dark:text-violet-200 hover:bg-violet-500/20 transition-colors"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-violet-500/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-700"
                style={{ width: `${Math.min(92, 18 + elapsedSeconds * 9)}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {lastRequest && !isGenerating && (
              <button
                type="button"
                onClick={() => void runOutlineGeneration(lastRequest)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 transition-colors shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Generation
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Section word allocations are normalized mathematically to total exactly{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {Number.isFinite(wordLimit) ? wordLimit.toLocaleString() : '0'}
            </span>{' '}
            words.
          </p>
          <button
            type="submit"
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            <span>{isGenerating ? 'Generating Outline...' : 'Generate Structured Outline'}</span>
          </button>
        </div>
      </form>

      {/* Saved Outlines Selector */}
      {outlines.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">Saved:</span>
          {outlines.slice(0, 8).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setActiveOutlineId(o.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors max-w-[220px] truncate ${
                activeOutline?.id === o.id
                  ? 'bg-violet-600 text-white'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] text-slate-700 dark:text-slate-300 hover:border-violet-500/40'
              }`}
            >
              {o.suggestedTitle || o.topic}
            </button>
          ))}
        </div>
      )}

      {/* Active Outline View */}
      {activeOutline ? (
        <div className="space-y-6">
          {/* Header & Export Toolbar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeOutline.essayType} · {activeOutline.academicLevel} · {activeOutline.citationStyle} · {activeOutline.language}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {activeOutline.suggestedTitle || activeOutline.topic}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeOutline.topicExplanation}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onClick={() => createDocumentFromOutline(activeOutline)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => exportAsPdf(activeOutline.suggestedTitle || activeOutline.topic, exportSections(activeOutline))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => void exportAsDocx(activeOutline.suggestedTitle || activeOutline.topic, exportSections(activeOutline))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  DOCX
                </button>
                <button
                  type="button"
                  onClick={() => exportAsMarkdown(activeOutline.suggestedTitle || activeOutline.topic, outlineToMarkdown(activeOutline))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  MD
                </button>
                <button
                  type="button"
                  onClick={() => exportAsPlainText(activeOutline.suggestedTitle || activeOutline.topic, outlineToMarkdown(activeOutline))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  TXT
                </button>
                <button
                  type="button"
                  aria-label="Print outline"
                  onClick={() => window.print()}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Delete outline"
                  onClick={() => deleteOutline(activeOutline.id)}
                  className="rounded-lg border border-red-500/30 p-2 text-red-500 hover:bg-red-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Essay Objective</h3>
                <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {activeOutline.essayObjective}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Core Thesis Statement</h3>
                <p className="mt-1.5 text-sm font-medium text-violet-700 dark:text-cyan-300 leading-relaxed">
                  {activeOutline.thesisStatement}
                </p>
              </div>
            </div>

            {/* Word Budget Summary Bar */}
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  Allocated: {sectionSum.toLocaleString()} / {activeOutline.wordLimit.toLocaleString()} words
                </span>
                {sectionSum === activeOutline.wordLimit ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Exact total match</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleRebalance}
                    className="text-amber-600 dark:text-amber-400 underline font-medium"
                  >
                    Rebalance to exact target
                  </button>
                )}
              </div>
              <span className="text-slate-500 dark:text-slate-400">
                {activeOutline.sections.length} sections
              </span>
            </div>
          </div>

          {/* Section Breakdown */}
          <div className="space-y-4">
            {activeOutline.sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424]/90 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/70">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      Section {idx + 1} · {sec.role}
                    </p>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                      {sec.heading}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 no-print">
                    <label htmlFor={`sec-words-${sec.id}`} className="sr-only">
                      Word target for {sec.heading}
                    </label>
                    <input
                      id={`sec-words-${sec.id}`}
                      type="number"
                      min={10}
                      max={10000}
                      value={sec.allocatedWords}
                      onChange={(e) => handleUpdateSectionWordTarget(idx, Number(e.target.value))}
                      className="w-20 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2 py-1 text-right text-xs font-mono tabular-nums text-slate-900 dark:text-white"
                    />
                    <span className="text-xs text-slate-400">words</span>
                    <button
                      type="button"
                      aria-label={`Move ${sec.heading} up`}
                      onClick={() => handleMoveSection(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${sec.heading} down`}
                      onClick={() => handleMoveSection(idx, 1)}
                      disabled={idx === activeOutline.sections.length - 1}
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy ${sec.heading}`}
                      onClick={() =>
                        void handleCopy(
                          `${sec.heading} (${sec.allocatedWords} words)\n${sec.mainArgument}\n${sec.supportingPoints.join('\n- ')}`,
                          sec.id
                        )
                      }
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedId === sec.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${sec.heading}`}
                      onClick={() => handleDeleteSection(idx)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  {sec.hook && (
                    <p><strong className="text-slate-900 dark:text-white">Hook:</strong> {sec.hook}</p>
                  )}
                  {sec.backgroundContext && (
                    <p><strong className="text-slate-900 dark:text-white">Background Context:</strong> {sec.backgroundContext}</p>
                  )}
                  <p><strong className="text-slate-900 dark:text-white">Main Argument:</strong> {sec.mainArgument}</p>

                  {sec.supportingPoints.length > 0 && (
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white mb-1">Supporting Points</p>
                      <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                        {sec.supportingPoints.map((pt, i) => <li key={i}>{pt}</li>)}
                      </ul>
                    </div>
                  )}

                  {sec.suggestedEvidence.length > 0 && (
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white mb-1">Suggested Evidence to Research</p>
                      <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                        {sec.suggestedEvidence.map((ev, i) => <li key={i}>{ev}</li>)}
                      </ul>
                    </div>
                  )}

                  {sec.examples.length > 0 && (
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white mb-1">Illustrative Examples</p>
                      <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                        {sec.examples.map((ex, i) => <li key={i}>{ex}</li>)}
                      </ul>
                    </div>
                  )}

                  {(sec.counterargument || sec.rebuttal) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                      {sec.counterargument && (
                        <p><strong className="text-slate-900 dark:text-white">Counterargument:</strong> {sec.counterargument}</p>
                      )}
                      {sec.rebuttal && (
                        <p><strong className="text-slate-900 dark:text-white">Rebuttal:</strong> {sec.rebuttal}</p>
                      )}
                    </div>
                  )}

                  {sec.transitionSentence && (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400">
                      Transition: “{sec.transitionSentence}”
                    </p>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/70 text-xs">
                    <div>
                      <p className="font-semibold text-violet-700 dark:text-violet-300 mb-0.5">Why This Section Matters</p>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{sec.whyImportant}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-cyan-700 dark:text-cyan-300 mb-0.5">How to Develop Independently</p>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{sec.howToDevelop}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Conclusion & Research Suggestions */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Final Takeaway</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeOutline.conclusionTakeaway}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Research Suggestions</h3>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {activeOutline.researchSuggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 px-6 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-medium text-slate-900 dark:text-white">No outline generated yet</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Enter a topic and custom word limit above to create a structured blueprint with exact section word budgets.
          </p>
        </div>
      )}
    </div>
  );
};
