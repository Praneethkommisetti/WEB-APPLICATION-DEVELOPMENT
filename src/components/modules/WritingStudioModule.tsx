import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Download,
  Heading2,
  History,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  Quote,
  Redo2,
  Sparkles,
  Underline as UnderlineIcon,
  Undo2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { editSectionWithAI } from '../../services/aiClient';
import { CITATION_STYLES, type CitationRecord, type CitationStyle, type WritingDocument } from '../../types/essaycraft';
import { formatBibliography } from '../../utils/citations';
import {
  exportAsDocx,
  exportAsMarkdown,
  exportAsPdf,
  exportAsPlainText,
  htmlToPlainText,
} from '../../utils/exporters';
import { countWords, estimateReadingMinutes } from '../../utils/wordAllocation';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const WritingStudioModule: React.FC = () => {
  const {
    language,
    documents,
    activeDocumentId,
    setActiveDocumentId,
    saveDocument,
    showToast,
  } = useWorkspace();

  const activeDoc: WritingDocument | null =
    documents.find((d) => !d.trashed && d.id === activeDocumentId) ||
    documents.find((d) => !d.trashed) ||
    null;

  const [focusMode, setFocusMode] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showCitations, setShowCitations] = useState(false);
  const [aiActionLoading, setAiActionLoading] = useState(false);
  const [pendingSuggestion, setPendingSuggestion] = useState<{
    revisedText: string;
    rationale: string;
    heading: string;
  } | null>(null);
  const [newCit, setNewCit] = useState({ author: '', year: '', title: '', publisher: '', url: '' });
  const [saveState, setSaveState] = useState('Saved locally');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const createNewDraft = () => {
    const now = new Date().toISOString();
    const blank: WritingDocument = {
      id: `doc-${Date.now()}`,
      title: 'Untitled Essay Draft',
      folder: 'Drafts',
      tags: [],
      favorite: false,
      archived: false,
      trashed: false,
      contentHtml: '<h2>Introduction</h2><p>Start writing your essay here...</p>',
      outlineSections: [],
      targetWords: 1200,
      wordCount: 5,
      citationStyle: 'APA',
      references: [],
      versions: [],
      createdAt: now,
      updatedAt: now,
    };
    saveDocument(blank);
    setActiveDocumentId(blank.id);
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: 'Begin drafting your introduction, arguments, and conclusion...' }),
    ],
    content: activeDoc?.contentHtml || '',
    onUpdate: ({ editor: ed }) => {
      if (!activeDoc) return;
      const html = ed.getHTML();
      const words = countWords(html);
      setSaveState('Saving...');
      saveDocument({
        ...activeDoc,
        contentHtml: html,
        wordCount: words,
        updatedAt: new Date().toISOString(),
      });
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => setSaveState('Autosaved'), 350);
    },
  });

  // Sync editor content only when switching documents
  useEffect(() => {
    if (!editor || !activeDoc) return;
    if (editor.getHTML() !== activeDoc.contentHtml) {
      editor.commands.setContent(activeDoc.contentHtml || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDoc?.id, editor]);

  const liveWords = editor ? countWords(editor.getHTML()) : activeDoc?.wordCount || 0;
  const charCount = editor ? editor.getText().length : 0;
  const readingMins = estimateReadingMinutes(liveWords);

  const handleSaveSnapshot = () => {
    if (!activeDoc || !editor) return;
    const snap = {
      id: `v-${Date.now()}`,
      label: `Snapshot ${activeDoc.versions.length + 1}`,
      contentHtml: editor.getHTML(),
      wordCount: liveWords,
      savedAt: new Date().toISOString(),
    };
    saveDocument({
      ...activeDoc,
      versions: [snap, ...(activeDoc.versions || [])].slice(0, 15),
    });
    showToast('Version snapshot saved');
  };

  const handleRunSectionAI = async (action: 'expand' | 'shorten' | 'polish' | 'regenerate' | 'counterargument') => {
    if (!activeDoc || !editor) return;
    const selection = editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ');
    const targetText = selection.trim() || htmlToPlainText(editor.getHTML()).slice(0, 4000);
    if (!targetText) {
      showToast('Select a paragraph or write some text first.');
      return;
    }
    setAiActionLoading(true);
    try {
      const res = await editSectionWithAI({
        action,
        sectionHeading: selection.trim() ? 'Selected excerpt' : activeDoc.title,
        currentText: targetText,
        essayTopic: activeDoc.title,
        language,
      });
      setPendingSuggestion({
        revisedText: res.revisedText,
        rationale: res.rationale,
        heading: action,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI edit failed.');
    } finally {
      setAiActionLoading(false);
    }
  };

  const handleAcceptSuggestion = () => {
    if (!pendingSuggestion || !editor) return;
    const html = pendingSuggestion.revisedText
      .split(/\n+/)
      .filter((line) => line.trim().length > 0)
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join('');
    editor.chain().focus().insertContent(html || `<p>${escapeHtml(pendingSuggestion.revisedText)}</p>`).run();
    setPendingSuggestion(null);
    showToast('Inserted AI suggestion into draft');
  };

  const handleAddCitation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !newCit.title.trim()) return;
    const record: CitationRecord = {
      id: `cit-${Date.now()}`,
      author: newCit.author.trim(),
      year: newCit.year.trim(),
      title: newCit.title.trim(),
      publisher: newCit.publisher.trim(),
      url: newCit.url.trim(),
    };
    saveDocument({
      ...activeDoc,
      references: [...(activeDoc.references || []), record],
    });
    setNewCit({ author: '', year: '', title: '', publisher: '', url: '' });
    showToast('Added reference');
  };

  const moveOutlineSection = (index: number, dir: -1 | 1) => {
    if (!activeDoc) return;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= activeDoc.outlineSections.length) return;
    const list = [...activeDoc.outlineSections];
    const [moved] = list.splice(index, 1);
    list.splice(nextIdx, 0, moved);
    saveDocument({ ...activeDoc, outlineSections: list });
  };

  if (!activeDoc) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Writing Studio</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Create a new rich-text essay draft or open any generated outline directly in the studio.
        </p>
        <button
          type="button"
          onClick={createNewDraft}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
        >
          <Plus className="w-4 h-4" />
          New Essay Draft
        </button>
      </div>
    );
  }

  const plainBody = editor ? htmlToPlainText(editor.getHTML()) : '';

  return (
    <div className={focusMode ? 'fixed inset-0 z-50 bg-white dark:bg-[#080B14] flex flex-col overflow-hidden' : 'mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-5'}>
      {/* Top Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <input
            type="text"
            aria-label="Document title"
            value={activeDoc.title}
            onChange={(e) => saveDocument({ ...activeDoc, title: e.target.value, updatedAt: new Date().toISOString() })}
            className="min-w-0 flex-1 max-w-md bg-transparent font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white focus:outline-none border-b border-transparent focus:border-violet-500"
          />
          <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">{saveState}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={createNewDraft}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <History className="w-3.5 h-3.5" />
            Snapshot
          </button>
          <button
            type="button"
            onClick={() => setShowVersions((v) => !v)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            History ({activeDoc.versions?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setShowCitations((v) => !v)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Citations ({activeDoc.references?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => exportAsPdf(activeDoc.title, [{ heading: '', body: plainBody }])}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => void exportAsDocx(activeDoc.title, [{ heading: '', body: plainBody }])}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            DOCX
          </button>
          <button
            type="button"
            onClick={() => exportAsMarkdown(activeDoc.title, plainBody)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            MD
          </button>
          <button
            type="button"
            onClick={() => exportAsPlainText(activeDoc.title, plainBody)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            TXT
          </button>
          <button
            type="button"
            aria-label="Print document"
            onClick={() => window.print()}
            className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
            onClick={() => setFocusMode((v) => !v)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300"
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Formatting & AI Assist Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] px-3 py-2 no-print">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { icon: Bold, label: 'Bold', fn: () => editor?.chain().focus().toggleBold().run(), active: editor?.isActive('bold') },
            { icon: Italic, label: 'Italic', fn: () => editor?.chain().focus().toggleItalic().run(), active: editor?.isActive('italic') },
            { icon: UnderlineIcon, label: 'Underline', fn: () => editor?.chain().focus().toggleUnderline().run(), active: editor?.isActive('underline') },
            { icon: Heading2, label: 'Heading 2', fn: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), active: editor?.isActive('heading', { level: 2 }) },
            { icon: List, label: 'Bullet list', fn: () => editor?.chain().focus().toggleBulletList().run(), active: editor?.isActive('bulletList') },
            { icon: ListOrdered, label: 'Numbered list', fn: () => editor?.chain().focus().toggleOrderedList().run(), active: editor?.isActive('orderedList') },
            { icon: Quote, label: 'Blockquote', fn: () => editor?.chain().focus().toggleBlockquote().run(), active: editor?.isActive('blockquote') },
            { icon: Undo2, label: 'Undo', fn: () => editor?.chain().focus().undo().run(), active: false },
            { icon: Redo2, label: 'Redo', fn: () => editor?.chain().focus().redo().run(), active: false },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                aria-label={tool.label}
                onClick={tool.fn}
                className={`p-1.5 rounded-md transition-colors ${
                  tool.active
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 mr-0.5" aria-hidden="true" />
          {(['expand', 'shorten', 'polish', 'counterargument'] as const).map((act) => (
            <button
              key={act}
              type="button"
              disabled={aiActionLoading}
              onClick={() => void handleRunSectionAI(act)}
              className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium capitalize text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 disabled:opacity-50"
            >
              {act}
            </button>
          ))}
          {aiActionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />}
        </div>
      </div>

      {/* Pending AI Suggestion Review (Never silently overwrites) */}
      {pendingSuggestion && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-cyan-800 dark:text-cyan-200 capitalize">
              AI {pendingSuggestion.heading} suggestion — review before inserting
            </h3>
            <button type="button" onClick={() => setPendingSuggestion(null)} className="p-1 text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
            {pendingSuggestion.revisedText}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            <strong>Why:</strong> {pendingSuggestion.rationale}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAcceptSuggestion}
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
            >
              <Check className="w-3.5 h-3.5" /> Insert into Draft
            </button>
            <button
              type="button"
              onClick={() => setPendingSuggestion(null)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {/* Split-Screen Editor + Outline/History/Citations */}
      <div className={`grid grid-cols-1 ${focusMode ? '' : 'lg:grid-cols-12'} gap-5 flex-1 min-h-0 overflow-y-auto`}>
        <div className={`${focusMode ? 'max-w-3xl mx-auto w-full p-6' : 'lg:col-span-8'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 sm:p-8`}>
          <EditorContent editor={editor} className="text-slate-900 dark:text-slate-100 text-[15px]" />

          <div className="mt-6 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              {liveWords.toLocaleString()} / {(activeDoc.targetWords || 1200).toLocaleString()} words · {charCount.toLocaleString()} chars · {readingMins} min read
            </span>
            <span>{activeDoc.citationStyle} style</span>
          </div>
        </div>

        {!focusMode && (
          <div className="lg:col-span-4 space-y-4">
            {activeDoc.outlineSections.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Outline Sections (Reorder)
                </h3>
                {activeDoc.outlineSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-100 truncate">{sec.heading}</p>
                      <p className="text-slate-400 font-mono tabular-nums">{sec.allocatedWords}w target</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button type="button" aria-label={`Move ${sec.heading} up`} onClick={() => moveOutlineSection(idx, -1)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" aria-label={`Move ${sec.heading} down`} onClick={() => moveOutlineSection(idx, 1)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showVersions && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 space-y-2">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Version History</h3>
                {!activeDoc.versions || activeDoc.versions.length === 0 ? (
                  <p className="text-xs text-slate-400">Click Snapshot to save a version checkpoint.</p>
                ) : (
                  activeDoc.versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-slate-100">{v.label}</p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">{v.wordCount}w · {new Date(v.savedAt).toLocaleTimeString()}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          editor?.commands.setContent(v.contentHtml);
                          saveDocument({ ...activeDoc, contentHtml: v.contentHtml, wordCount: v.wordCount });
                          showToast(`Restored ${v.label}`);
                        }}
                        className="text-cyan-600 dark:text-cyan-400 hover:underline shrink-0"
                      >
                        Restore
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {showCitations && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bibliography Manager</h3>
                  <select
                    aria-label="Citation style"
                    value={activeDoc.citationStyle}
                    onChange={(e) => saveDocument({ ...activeDoc, citationStyle: e.target.value as CitationStyle })}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-0.5 text-[11px]"
                  >
                    {CITATION_STYLES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <form onSubmit={handleAddCitation} className="space-y-2">
                  <input value={newCit.title} onChange={(e) => setNewCit((s) => ({ ...s, title: e.target.value }))} placeholder="Source title *" className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={newCit.author} onChange={(e) => setNewCit((s) => ({ ...s, author: e.target.value }))} placeholder="Author" className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs" />
                    <input value={newCit.year} onChange={(e) => setNewCit((s) => ({ ...s, year: e.target.value }))} placeholder="Year" className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs" />
                  </div>
                  <input value={newCit.url} onChange={(e) => setNewCit((s) => ({ ...s, url: e.target.value }))} placeholder="URL (optional)" className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-2.5 py-1.5 text-xs" />
                  <button type="submit" className="w-full rounded-lg bg-violet-600 py-1.5 text-xs font-medium text-white hover:bg-violet-500">
                    Add Reference
                  </button>
                </form>

                {activeDoc.references?.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-words">
                      {formatBibliography(activeDoc.references, activeDoc.citationStyle)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const bibHtml = formatBibliography(activeDoc.references, activeDoc.citationStyle)
                          .split(/\n{2,}/)
                          .filter((entry) => entry.trim().length > 0)
                          .map((entry) => `<p>${escapeHtml(entry)}</p>`)
                          .join('');
                        editor?.chain().focus().insertContent(`<h3>References</h3>${bibHtml}`).run();
                        showToast('Inserted bibliography into draft');
                      }}
                      className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                    >
                      Insert bibliography at cursor
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Document Switcher */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Your Drafts</h3>
              {documents.filter((d) => !d.trashed).slice(0, 8).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setActiveDocumentId(d.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                    activeDoc.id === d.id
                      ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{d.title}</span>
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">{d.wordCount}w</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
