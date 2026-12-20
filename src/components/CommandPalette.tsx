import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderOpen,
  GitBranch,
  GraduationCap,
  Home,
  Lightbulb,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  BarChart3,
  X,
} from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { WorkspaceModule } from '../types/essaycraft';

const MODULES: Array<{ id: WorkspaceModule; label: string; group: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Workspace Home', group: 'Navigate', icon: Home },
  { id: 'assistant', label: 'AI Assistant', group: 'Navigate', icon: MessageSquare },
  { id: 'outline', label: 'Outline Studio', group: 'Navigate', icon: FileText },
  { id: 'research', label: 'Deep Research', group: 'Navigate', icon: Search },
  { id: 'truth', label: 'Truth Engine', group: 'Navigate', icon: ShieldCheck },
  { id: 'canvas', label: 'Knowledge Canvas', group: 'Navigate', icon: GitBranch },
  { id: 'writing', label: 'Writing Studio', group: 'Navigate', icon: BookOpen },
  { id: 'ideas', label: 'Idea Lab', group: 'Navigate', icon: Lightbulb },
  { id: 'professor', label: 'AI Professor', group: 'Navigate', icon: GraduationCap },
  { id: 'documents', label: 'Document Intelligence', group: 'Navigate', icon: Upload },
  { id: 'analytics', label: 'Writing Analytics', group: 'Navigate', icon: BarChart3 },
  { id: 'library', label: 'My Library', group: 'Navigate', icon: FolderOpen },
  { id: 'settings', label: 'Settings & Profile', group: 'Navigate', icon: Settings },
];

export const CommandPalette: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    setActiveModule,
    conversations,
    setActiveConversationId,
    outlines,
    setActiveOutlineId,
    documents,
    setActiveDocumentId,
    researchReports,
  } = useWorkspace();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (s: string) => !q || s.toLowerCase().includes(q);
    return {
      modules: MODULES.filter((m) => match(m.label)),
      outlines: outlines.filter((o) => match(o.suggestedTitle || o.topic)).slice(0, 5),
      documents: documents.filter((d) => !d.trashed && match(d.title)).slice(0, 5),
      conversations: conversations.filter((c) => !c.trashed && match(c.title)).slice(0, 5),
      research: researchReports.filter((r) => match(r.query)).slice(0, 3),
    };
  }, [query, outlines, documents, conversations, researchReports]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm p-4 pt-[12vh]"
      onClick={() => setCommandOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Global command palette and search"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandOpen(false);
            }}
            placeholder="Jump to a module or search outlines, drafts, chats, research..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close command palette"
            onClick={() => setCommandOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
          {results.modules.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">Modules</p>
              {results.modules.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(m.id);
                      setCommandOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-violet-500/10 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
                  >
                    <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {results.outlines.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">Saved Outlines</p>
              {results.outlines.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setActiveOutlineId(o.id);
                    setActiveModule('outline');
                    setCommandOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-violet-500/10"
                >
                  <span className="truncate">{o.suggestedTitle || o.topic}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">{o.wordLimit}w</span>
                </button>
              ))}
            </div>
          )}

          {results.documents.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">Documents</p>
              {results.documents.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setActiveDocumentId(d.id);
                    setActiveModule('writing');
                    setCommandOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-violet-500/10"
                >
                  <span className="truncate">{d.title}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">{d.wordCount}w</span>
                </button>
              ))}
            </div>
          )}

          {results.conversations.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">Conversations</p>
              {results.conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveConversationId(c.id);
                    setActiveModule('assistant');
                    setCommandOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-violet-500/10"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))}
            </div>
          )}

          {results.modules.length === 0 &&
            results.outlines.length === 0 &&
            results.documents.length === 0 &&
            results.conversations.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-400">No matches found for “{query}”.</p>
            )}
        </div>
      </div>
    </div>
  );
};
