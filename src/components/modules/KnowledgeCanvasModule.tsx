import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { BookOpen, Download, GitBranch, Loader2, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { generateKnowledgeMap } from '../../services/aiClient';
import type { KnowledgeMapRecord, KnowledgeNodeData } from '../../types/essaycraft';
import { downloadTextFile } from '../../utils/exporters';

const CATEGORY_COLORS: Record<KnowledgeNodeData['category'], string> = {
  topic: '#8B5CF6',
  argument: '#22D3EE',
  evidence: '#10B981',
  counter: '#F59E0B',
  question: '#EC4899',
  concept: '#6366F1',
};

function layoutGraph(record: KnowledgeMapRecord): { nodes: Node[]; edges: Edge[] } {
  const root = record.nodes.find((n) => n.id === 'root') || record.nodes[0];
  const others = record.nodes.filter((n) => n.id !== root?.id);
  const primaries = others.filter((n) => !n.parentId || n.parentId === root?.id);
  const secondaries = others.filter((n) => n.parentId && n.parentId !== root?.id);

  const flowNodes: Node[] = [];
  const positions = new Map<string, { x: number; y: number }>();

  if (root) {
    positions.set(root.id, { x: 420, y: 240 });
    flowNodes.push({
      id: root.id,
      position: { x: 420, y: 240 },
      data: { label: root.label },
      style: {
        background: '#0E1424',
        color: '#F8FAFC',
        border: `2px solid ${CATEGORY_COLORS[root.category]}`,
        borderRadius: 12,
        padding: '10px 16px',
        fontWeight: 600,
        fontSize: 13,
        width: 190,
        textAlign: 'center',
      },
    });
  }

  const pCount = Math.max(1, primaries.length);
  primaries.forEach((n, idx) => {
    const angle = (idx / pCount) * Math.PI * 2 - Math.PI / 2;
    const x = 420 + Math.cos(angle) * 280;
    const y = 240 + Math.sin(angle) * 190;
    positions.set(n.id, { x, y });
    flowNodes.push({
      id: n.id,
      position: { x, y },
      data: { label: n.label },
      style: {
        background: '#111827',
        color: '#F8FAFC',
        border: `1.5px solid ${CATEGORY_COLORS[n.category] || '#6366F1'}`,
        borderRadius: 10,
        padding: '8px 12px',
        fontSize: 12,
        width: 165,
        textAlign: 'center',
      },
    });
  });

  secondaries.forEach((n, idx) => {
    const parentPos = (n.parentId && positions.get(n.parentId)) || { x: 420, y: 240 };
    const dx = parentPos.x - 420;
    const dy = parentPos.y - 240;
    const mag = Math.max(1, Math.hypot(dx, dy));
    const offset = (idx % 2 === 0 ? -1 : 1) * 58;
    const x = parentPos.x + (dx / mag) * 165 - (dy / mag) * offset;
    const y = parentPos.y + (dy / mag) * 135 + (dx / mag) * offset;
    flowNodes.push({
      id: n.id,
      position: { x, y },
      data: { label: n.label },
      style: {
        background: '#0B1020',
        color: '#E2E8F0',
        border: `1px solid ${CATEGORY_COLORS[n.category] || '#475569'}`,
        borderRadius: 8,
        padding: '6px 10px',
        fontSize: 11,
        width: 150,
        textAlign: 'center',
      },
    });
  });

  const flowEdges: Edge[] = record.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    style: { stroke: '#64748b', strokeWidth: 1.4 },
    labelStyle: { fill: '#94a3b8', fontSize: 10 },
    labelBgStyle: { fill: '#080B14', fillOpacity: 0.85 },
  }));

  return { nodes: flowNodes, edges: flowEdges };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildKnowledgeMapSvg(record: KnowledgeMapRecord, nodes: Node[], edges: Edge[]): string {
  const pos = new Map<string, { x: number; y: number; w: number; h: number }>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    const w = Number((n.style as { width?: number })?.width || 170);
    const h = 48;
    pos.set(n.id, { x: n.position.x, y: n.position.y, w, h });
    minX = Math.min(minX, n.position.x - 40);
    minY = Math.min(minY, n.position.y - 40);
    maxX = Math.max(maxX, n.position.x + w + 40);
    maxY = Math.max(maxY, n.position.y + h + 40);
  }
  const width = Math.max(640, Math.round(maxX - minX));
  const height = Math.max(420, Math.round(maxY - minY));
  const ox = Number.isFinite(minX) ? -minX : 0;
  const oy = Number.isFinite(minY) ? -minY : 0;

  const edgeLines = edges
    .map((e) => {
      const a = pos.get(e.source);
      const b = pos.get(e.target);
      if (!a || !b) return '';
      const x1 = a.x + a.w / 2 + ox;
      const y1 = a.y + a.h / 2 + oy;
      const x2 = b.x + b.w / 2 + ox;
      const y2 = b.y + b.h / 2 + oy;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="1.5" />` +
        (e.label ? `<text x="${mx}" y="${my - 4}" text-anchor="middle" fill="#94a3b8" font-family="Inter, sans-serif" font-size="10">${escapeXml(String(e.label))}</text>` : '');
    })
    .join('\n');

  const nodeBoxes = nodes
    .map((n) => {
      const meta = pos.get(n.id)!;
      const rec = record.nodes.find((rn) => rn.id === n.id);
      const stroke = rec ? CATEGORY_COLORS[rec.category] : '#6366F1';
      const x = meta.x + ox;
      const y = meta.y + oy;
      const label = escapeXml(String((n.data as { label?: string })?.label || n.id)).slice(0, 42);
      return `<rect x="${x}" y="${y}" width="${meta.w}" height="${meta.h}" rx="10" fill="#0E1424" stroke="${stroke}" stroke-width="1.8" />` +
        `<text x="${x + meta.w / 2}" y="${y + 28}" text-anchor="middle" fill="#F8FAFC" font-family="Inter, sans-serif" font-size="11.5" font-weight="500">${label}</text>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n<rect width="100%" height="100%" fill="#080B14" />\n<text x="24" y="28" fill="#F8FAFC" font-family="Space Grotesk, Inter, sans-serif" font-size="16" font-weight="600">${escapeXml(record.title)}</text>\n${edgeLines}\n${nodeBoxes}\n</svg>`;
}

export const KnowledgeCanvasModule: React.FC = () => {
  const { language, knowledgeMaps, saveKnowledgeMap, setPendingOutlineTopic, setActiveModule, showToast } =
    useWorkspace();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeMap, setActiveMap] = useState<KnowledgeMapRecord | null>(knowledgeMaps[0] || null);
  const [selectedNode, setSelectedNode] = useState<KnowledgeNodeData | null>(null);

  const graph = useMemo(() => {
    if (!activeMap) return { nodes: [], edges: [] };
    return layoutGraph(activeMap);
  }, [activeMap]);

  const runGenerate = async () => {
    if (topic.trim().length < 2) {
      setError('Enter a topic to map.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const map = await generateKnowledgeMap({ topic: topic.trim(), language });
      saveKnowledgeMap(map);
      setActiveMap(map);
      setSelectedNode(map.nodes[0] || null);
      showToast(`Generated ${map.nodes.length} concept nodes`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate knowledge map.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGenerate();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Knowledge Canvas
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Map arguments, evidence, questions, and counterpoints visually. Drag, zoom, inspect, and convert to an outline.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4"
      >
        <input
          type="text"
          aria-label="Knowledge map topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g., Ethics of Gene Editing in Human Embryos"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
          <span>{loading ? 'Mapping...' : 'Generate Map'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <span>{error}</span>
          {topic.trim().length >= 2 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void runGenerate()}
              className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {knowledgeMaps.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {knowledgeMaps.slice(0, 6).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => { setActiveMap(m); setSelectedNode(m.nodes[0] || null); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeMap?.id === m.id
                  ? 'bg-violet-600 text-white'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.title}
            </button>
          ))}
        </div>
      )}

      {activeMap ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#080B14] overflow-hidden h-[500px]" data-testid="knowledge-canvas-surface">
            <ReactFlow
              nodes={graph.nodes}
              edges={graph.edges}
              fitView
              onNodeClick={(_ev, node) => {
                const found = activeMap.nodes.find((n) => n.id === node.id) || null;
                setSelectedNode(found);
              }}
            >
              <Background color="#1e293b" gap={22} />
              <Controls />
              <MiniMap nodeStrokeColor="#8B5CF6" nodeColor="#111827" maskColor="rgba(8,11,20,0.7)" />
            </ReactFlow>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                {Object.entries(CATEGORY_COLORS).map(([k, col]) => (
                  <span key={k} className="inline-flex items-center gap-1 capitalize">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                    {k}
                  </span>
                ))}
              </div>

              {selectedNode ? (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] font-medium capitalize text-cyan-600 dark:text-cyan-400">
                    {selectedNode.category}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedNode.label}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedNode.explanation}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Select any node on the map to inspect its explanation.</p>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setPendingOutlineTopic(activeMap.topic);
                  setActiveModule('outline');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 py-2 text-xs font-medium text-white hover:bg-cyan-500"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Convert to Outline
              </button>
              <button
                type="button"
                onClick={() => {
                  const svg = buildKnowledgeMapSvg(activeMap, graph.nodes, graph.edges);
                  downloadTextFile(svg, `knowledge-map-${activeMap.id}.svg`, 'image/svg+xml');
                  showToast('Exported concept map diagram (SVG)');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export Diagram (SVG)
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    JSON.stringify(activeMap, null, 2),
                    `knowledge-map-${activeMap.id}.json`,
                    'application/json'
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 text-center px-6">
          <GitBranch className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate a concept map to explore relationships across arguments, evidence, and counterpoints.
          </p>
        </div>
      )}
    </div>
  );
};
