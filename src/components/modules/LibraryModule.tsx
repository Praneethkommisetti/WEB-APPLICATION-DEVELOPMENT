import React, { useMemo, useState } from 'react';
import { Archive, FolderOpen, RotateCcw, Search, Share2, Star, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { VisualRenderer } from '../visuals/VisualRenderer';

export const LibraryModule: React.FC = () => {
  const {
    outlines,
    documents,
    researchReports,
    knowledgeMaps,
    savedVisuals,
    setActiveOutlineId,
    setActiveDocumentId,
    setActiveModule,
    saveDocument,
    deleteDocument,
    deleteOutline,
    deleteSavedVisual,
    showToast,
  } = useWorkspace();

  const [tab, setTab] = useState<'documents' | 'outlines' | 'research' | 'maps' | 'visuals' | 'trash'>('documents');
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('All');

  const folders = useMemo(() => {
    const set = new Set<string>(['All']);
    documents.filter((d) => !d.trashed).forEach((d) => set.add(d.folder || 'General'));
    return Array.from(set);
  }, [documents]);

  const q = search.trim().toLowerCase();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Personal Knowledge Library
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize saved drafts, outlines, research reports, and concept maps. Private by default.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            aria-label="Search library"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search library..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1424] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
        {(
          [
            ['documents', `Drafts (${documents.filter((d) => !d.trashed).length})`],
            ['outlines', `Outlines (${outlines.length})`],
            ['research', `Research (${researchReports.length})`],
            ['maps', `Maps (${knowledgeMaps.length})`],
            ['visuals', `Visuals (${savedVisuals.length})`],
            ['trash', `Trash (${documents.filter((d) => d.trashed).length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'documents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  folderFilter === f
                    ? 'bg-slate-900 dark:bg-slate-700 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {documents
              .filter(
                (d) =>
                  !d.trashed &&
                  (folderFilter === 'All' || d.folder === folderFilter) &&
                  (!q || d.title.toLowerCase().includes(q))
              )
              .map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {d.folder} · {d.wordCount} words · {d.shareEnabled ? 'Link sharing on' : 'Private'}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setActiveDocumentId(d.id); setActiveModule('writing'); }}
                      className="mt-1 text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-cyan-400 transition-colors"
                    >
                      {d.title}
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Favorite ${d.title}`}
                        onClick={() => saveDocument({ ...d, favorite: !d.favorite })}
                        className={`p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${d.favorite ? 'text-amber-400' : 'text-slate-400'}`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle sharing for ${d.title}`}
                        onClick={() => {
                          saveDocument({ ...d, shareEnabled: !d.shareEnabled });
                          showToast(!d.shareEnabled ? 'Sharing enabled (viewer link)' : 'Set back to private');
                        }}
                        className={`p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${d.shareEnabled ? 'text-cyan-400' : 'text-slate-400'}`}
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Archive ${d.title}`}
                        onClick={() => saveDocument({ ...d, archived: !d.archived })}
                        className="p-1.5 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Move ${d.title} to trash`}
                      onClick={() => saveDocument({ ...d, trashed: true })}
                      className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
          {documents.filter((d) => !d.trashed).length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-12 text-center">
              <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Your drafts will appear here.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'outlines' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {outlines.filter((o) => !q || (o.suggestedTitle || o.topic).toLowerCase().includes(q)).map((o) => (
            <div key={o.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-400">{o.essayType} · {o.wordLimit} words · {o.citationStyle}</p>
                <button
                  type="button"
                  onClick={() => { setActiveOutlineId(o.id); setActiveModule('outline'); }}
                  className="mt-1 text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-cyan-400"
                >
                  {o.suggestedTitle || o.topic}
                </button>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-label={`Delete outline ${o.topic}`}
                  onClick={() => deleteOutline(o.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'research' && (
        <div className="space-y-3">
          {researchReports.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
              <p className="text-xs text-slate-400">{r.sources.length} sources · {new Date(r.createdAt).toLocaleDateString()}</p>
              <button
                type="button"
                onClick={() => setActiveModule('research')}
                className="mt-1 text-sm font-semibold text-slate-900 dark:text-white hover:text-cyan-400 text-left"
              >
                {r.query}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'maps' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {knowledgeMaps.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
              <p className="text-xs text-slate-400">{m.nodes.length} nodes · {m.edges.length} links</p>
              <button
                type="button"
                onClick={() => setActiveModule('canvas')}
                className="mt-1 text-sm font-semibold text-slate-900 dark:text-white hover:text-cyan-400 text-left"
              >
                {m.title}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'visuals' && (
        <div className="space-y-4">
          {savedVisuals
            .filter(
              (v) =>
                !q ||
                v.block.title.toLowerCase().includes(q) ||
                v.block.subject.toLowerCase().includes(q)
            )
            .map((v) => (
              <VisualRenderer
                key={v.id}
                block={v.block}
                compact
                onDeleteSaved={() => {
                  deleteSavedVisual(v.id);
                  showToast('Removed visual from Library');
                }}
                onNotify={showToast}
              />
            ))}
          {savedVisuals.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-12 text-center">
              <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Save any generated diagram, plot, structure, or 3D model from the AI Assistant to view it here.
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'trash' && (
        <div className="space-y-3">
          {documents.filter((d) => d.trashed).map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{d.title}</p>
                <p className="text-xs text-slate-400">{d.wordCount} words</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { saveDocument({ ...d, trashed: false }); showToast('Restored draft'); }}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
                <button
                  type="button"
                  onClick={() => deleteDocument(d.id)}
                  className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-600 dark:text-red-400"
                >
                  Delete Forever
                </button>
              </div>
            </div>
          ))}
          {documents.filter((d) => d.trashed).length === 0 && (
            <p className="py-10 text-center text-sm text-slate-400">Trash is empty.</p>
          )}
        </div>
      )}
    </div>
  );
};
