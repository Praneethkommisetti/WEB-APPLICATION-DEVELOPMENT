import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  FileText,
  GitBranch,
  GraduationCap,
  Lightbulb,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { fetchFollowUpSuggestions } from '../../services/aiClient';
import { AI_MODES, SUPPORTED_LANGUAGES, type AIModeId, type SupportedLanguage, type WorkspaceModule } from '../../types/essaycraft';
import { IntelligenceOrb } from '../BrandVisuals';

const SUGGESTED_TASKS: Array<{
  title: string;
  prompt: string;
  module: WorkspaceModule;
  autoSubmit?: boolean;
}> = [
  {
    title: 'Plan a 1,200-word argumentative essay',
    prompt: 'The long-term impact of urban green spaces on public mental health and climate resilience',
    module: 'outline',
  },
  {
    title: 'Run a source-grounded research briefing',
    prompt: 'What peer-reviewed evidence compares spaced repetition and active recall in university exam retention?',
    module: 'research',
    autoSubmit: true,
  },
  {
    title: 'Verify a factual claim in your draft',
    prompt: 'Check whether the claim you plan to cite is supported by credible sources before submitting.',
    module: 'truth',
  },
  {
    title: 'Explain a complex concept step by step',
    prompt: 'Explain Bayesian inference with simple everyday examples and practice questions.',
    module: 'assistant',
    autoSubmit: true,
  },
];

const QUICK_MODULES: Array<{ id: WorkspaceModule; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'outline', label: 'Outline Studio', desc: 'Exact-word essay blueprints', icon: FileText },
  { id: 'assistant', label: 'AI Assistant', desc: 'Streaming multi-mode chat', icon: MessageSquare },
  { id: 'research', label: 'Deep Research', desc: 'Search-grounded synthesis', icon: Search },
  { id: 'truth', label: 'Truth Engine', desc: 'Evidence-based claim checks', icon: ShieldCheck },
  { id: 'canvas', label: 'Knowledge Canvas', desc: 'Interactive concept maps', icon: GitBranch },
  { id: 'writing', label: 'Writing Studio', desc: 'Rich-text split editor', icon: BookOpen },
  { id: 'ideas', label: 'Idea Lab', desc: 'Angles & thesis brainstorming', icon: Lightbulb },
  { id: 'professor', label: 'AI Professor', desc: 'Flashcards & quizzes', icon: GraduationCap },
  { id: 'documents', label: 'Document Intelligence', desc: 'Analyze uploaded files', icon: Upload },
];

export const HomeModule: React.FC = () => {
  const { profile } = useAuth();
  const {
    setActiveModule,
    setPendingPrompt,
    setPendingMode,
    setPendingAutoSubmit,
    setPendingOutlineTopic,
    setPendingDocumentFile,
    language,
    setLanguage,
    documents,
    outlines,
    conversations,
    setActiveDocumentId,
    setActiveOutlineId,
    setActiveConversationId,
    showToast,
  } = useWorkspace();

  const [prompt, setPrompt] = useState('');
  const [selectedMode, setSelectedMode] = useState<AIModeId>('detailed');
  const [listening, setListening] = useState(false);
  const [dynamicSuggestions, setDynamicSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const name = profile?.displayName?.split(' ')[0] || 'Scholar';

  const launchAssistantWithQuestion = (question: string, modeToUse: AIModeId = selectedMode) => {
    const clean = question.trim();
    if (!clean) return;
    setActiveConversationId(null);
    setPendingMode(modeToUse);
    setPendingPrompt(clean);
    setPendingAutoSubmit(true);
    setActiveModule('assistant');
  };

  const handleComposeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = prompt.trim();
    if (!clean) return;
    if (selectedMode === 'outline') {
      setPendingOutlineTopic(clean);
      setActiveModule('outline');
    } else if (selectedMode === 'research') {
      setPendingPrompt(clean);
      setPendingAutoSubmit(true);
      setActiveModule('research');
    } else if (selectedMode === 'verify') {
      setPendingPrompt(clean);
      setPendingAutoSubmit(true);
      setActiveModule('truth');
    } else {
      launchAssistantWithQuestion(clean, selectedMode);
    }
    setPrompt('');
  };

  const handleGenerateTopicSuggestions = async () => {
    const clean = prompt.trim();
    if (clean.length < 3) {
      setSuggestError('Type a topic or problem statement (at least 3 characters) to generate 3 tailored questions.');
      return;
    }
    if (suggestLoading) return;
    setSuggestError('');
    setSuggestLoading(true);
    try {
      const list = await fetchFollowUpSuggestions({ topic: clean, language });
      if (list.length === 0) {
        setSuggestError('No suggestions were returned. Please retry.');
      } else {
        setDynamicSuggestions(list);
      }
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Unable to generate suggestions right now.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const toggleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice input is not supported in this browser. Type your prompt instead.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text) setPrompt((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const recentDocs = documents.filter((d) => !d.trashed).slice(0, 4);
  const recentOutlines = outlines.slice(0, 4);
  const recentChats = conversations.filter((c) => !c.trashed).slice(0, 4);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      {/* Greeting & Intelligence Orb */}
      <div className="flex flex-col items-center text-center">
        <IntelligenceOrb size={136} subtle />
        <h1 className="mt-4 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {greeting}, {name}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-xl">
          What would you like to structure, research, verify, or write today?
        </p>

        {/* Intelligent Prompt Composer */}
        <form
          onSubmit={handleComposeSubmit}
          className="mt-7 w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] shadow-lg focus-within:border-violet-500/60 transition-colors p-3 sm:p-4 text-left"
        >
          <label htmlFor="home-composer" className="sr-only">
            Enter your academic question, essay topic, or claim
          </label>
          <textarea
            id="home-composer"
            rows={3}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (suggestError) setSuggestError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleComposeSubmit(e);
              }
            }}
            placeholder="Ask a research question, paste an essay topic to outline, or enter a claim to check..."
            className="w-full resize-none bg-transparent text-sm sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <label htmlFor="home-mode" className="sr-only">
                AI Mode
              </label>
              <select
                id="home-mode"
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value as AIModeId)}
                className="flex-1 sm:flex-none min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {AI_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <label htmlFor="home-lang" className="sr-only">
                Response Language
              </label>
              <select
                id="home-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5">
              <div className="flex items-center gap-1">
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPendingDocumentFile(file);
                      setActiveModule('documents');
                      showToast(`Loaded "${file.name}" in Document Intelligence`);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach document"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  onClick={toggleVoice}
                  className={`rounded-lg p-2 transition-colors ${
                    listening
                      ? 'bg-red-500/15 text-red-500'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => void handleGenerateTopicSuggestions()}
                  disabled={suggestLoading || prompt.trim().length < 3}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-300 disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  {suggestLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">3 Angles</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Run</span>
              </button>
            </div>
          </div>
        </form>

        {/* Dynamic Topic Suggestions (Real AI-generated questions) */}
        {(suggestError || dynamicSuggestions.length > 0) && (
          <div className="mt-4 w-full max-w-3xl text-left space-y-2">
            {suggestError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300"
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {suggestError}
                </span>
                <button
                  type="button"
                  onClick={() => void handleGenerateTopicSuggestions()}
                  className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-500 shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}

            {dynamicSuggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Suggested questions for your topic (click any to ask AI Assistant):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {dynamicSuggestions.map((q, idx) => (
                    <button
                      key={`${idx}-${q}`}
                      type="button"
                      onClick={() => launchAssistantWithQuestion(q, selectedMode === 'outline' ? 'detailed' : selectedMode)}
                      className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-3 py-2.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-400 hover:bg-cyan-500/10 transition-colors leading-relaxed"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Suggested Academic Tasks */}
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-200 mb-3">
          Start with a focused task
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUGGESTED_TASKS.map((t) => (
            <button
              key={t.title}
              type="button"
              onClick={() => {
                if (t.module === 'outline') {
                  setPendingOutlineTopic(t.prompt);
                } else {
                  if (t.module === 'assistant') {
                    setActiveConversationId(null);
                    setPendingMode('detailed');
                  }
                  setPendingPrompt(t.prompt);
                  setPendingAutoSubmit(Boolean(t.autoSubmit));
                }
                setActiveModule(t.module);
              }}
              className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424]/75 p-4 text-left hover:border-violet-500/40 transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-cyan-300 transition-colors">
                  {t.title}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {t.prompt}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Recent Activity (Real User Data Only) */}
      {(recentDocs.length > 0 || recentOutlines.length > 0 || recentChats.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800/80">
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Recent Outlines
            </h3>
            {recentOutlines.length === 0 ? (
              <p className="text-xs text-slate-400">No saved outlines yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {recentOutlines.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOutlineId(o.id);
                        setActiveModule('outline');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    >
                      <span className="truncate">{o.suggestedTitle || o.topic}</span>
                      <span className="font-mono tabular-nums text-slate-400 shrink-0">{o.wordLimit}w</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Recent Documents
            </h3>
            {recentDocs.length === 0 ? (
              <p className="text-xs text-slate-400">No drafts created yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {recentDocs.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDocumentId(d.id);
                        setActiveModule('writing');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    >
                      <span className="truncate">{d.title}</span>
                      <span className="font-mono tabular-nums text-slate-400 shrink-0">{d.wordCount}w</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Continue Sessions
            </h3>
            {recentChats.length === 0 ? (
              <p className="text-xs text-slate-400">No conversations started yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {recentChats.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(c.id);
                        setActiveModule('assistant');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    >
                      <span className="truncate">{c.title}</span>
                      <span className="text-slate-400 shrink-0">{c.messages.length} msgs</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Specialized AI Tools Grid */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-200 mb-3">
          Specialized AI modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveModule(m.id)}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0E1424]/50 p-3.5 text-left hover:border-cyan-500/40 transition-colors"
              >
                <Icon className="w-4 h-4 text-violet-500 dark:text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{m.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
