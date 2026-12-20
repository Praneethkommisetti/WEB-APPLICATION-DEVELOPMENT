import React, { Suspense, lazy, useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { VisualBlock } from '../../types/visual';
import { SanitizedSvgVisual } from './SanitizedSvgVisual';
import { ChemistryVisual } from './ChemistryVisual';
import { SvgTemplateLibrary } from './SvgTemplateLibrary';

const MermaidVisual = lazy(() =>
  import('./MermaidVisual').then((m) => ({ default: m.MermaidVisual }))
);
const MathGraphVisual = lazy(() =>
  import('./MathGraphVisual').then((m) => ({ default: m.MathGraphVisual }))
);
const AnimationVisual = lazy(() =>
  import('./AnimationVisual').then((m) => ({ default: m.AnimationVisual }))
);
const ThreeDModelVisual = lazy(() =>
  import('./ThreeDModelVisual').then((m) => ({ default: m.ThreeDModelVisual }))
);

interface VisualRendererProps {
  block: VisualBlock;
  isDark?: boolean;
  compact?: boolean;
  onExplain?: (block: VisualBlock) => void;
  onSimplify?: (block: VisualBlock) => void;
  onRegenerate?: (block: VisualBlock) => void;
  onSaveToLibrary?: (block: VisualBlock) => void;
  onDeleteSaved?: () => void;
  onNotify?: (msg: string) => void;
  busy?: boolean;
}

function safeFileSlug(title: string): string {
  const slug = String(title || 'diagram')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'essaycraft-diagram';
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

class VisualErrorBoundary extends React.Component<
  { children: React.ReactNode; onRetry?: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onRetry?: () => void }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center space-y-2">
          <p className="text-xs text-amber-800 dark:text-amber-200">
            This visual could not be rendered cleanly.
          </p>
          {this.props.onRetry && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onRetry?.();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Regenerate Visual
            </button>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

function useDetectedDarkMode(explicitDark?: boolean): boolean {
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );

  useEffect(() => {
    if (typeof explicitDark === 'boolean') return;
    const root = document.documentElement;
    const update = () => setDomDark(root.classList.contains('dark'));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [explicitDark]);

  return typeof explicitDark === 'boolean' ? explicitDark : domDark;
}

const KIND_LABELS: Record<VisualBlock['kind'], string> = {
  mermaid: 'Mermaid Diagram',
  svg_template: 'Educational Illustration',
  svg_custom: 'Vector Diagram',
  math_graph: 'Mathematical Plot',
  chemistry: 'Molecular Structure',
  animation: 'Interactive Simulation',
  model_3d: 'Interactive 3D Model',
  notice: 'Visual Notice',
};

export const VisualRenderer: React.FC<VisualRendererProps> = ({
  block,
  isDark: explicitDark,
  compact = false,
  onExplain,
  onSimplify,
  onRegenerate,
  onSaveToLibrary,
  onDeleteSaved,
  onNotify,
  busy = false,
}) => {
  const isDark = useDetectedDarkMode(explicitDark);
  const printId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [zoom, setZoom] = useState(1);
  const [showLabels, setShowLabels] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const svgMarkupRef = useRef<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeExporterRef = useRef<(() => string | null) | null>(null);
  const cardRef = useRef<HTMLElement>(null);

  const handleSvgReady = useCallback((svg: string) => {
    svgMarkupRef.current = svg;
  }, []);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
    canvasRef.current = canvas;
  }, []);

  const handleRegisterExporter = useCallback((fn: (() => string | null) | null) => {
    threeExporterRef.current = fn;
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const canSvgExport =
    block.kind === 'mermaid' ||
    block.kind === 'svg_template' ||
    block.kind === 'svg_custom' ||
    block.kind === 'chemistry';
  const isCanvasVisual =
    block.kind === 'math_graph' || block.kind === 'animation' || block.kind === 'model_3d';

  const getCurrentSvgString = useCallback((): string | null => {
    if (svgMarkupRef.current) return svgMarkupRef.current;
    const found = cardRef.current?.querySelector('svg[viewBox], svg');
    if (found && !found.classList.contains('lucide')) {
      return new XMLSerializer().serializeToString(found);
    }
    return null;
  }, []);

  const exportPngDataUrl = useCallback(async (): Promise<string | null> => {
    if (block.kind === 'model_3d' && threeExporterRef.current) {
      return threeExporterRef.current();
    }
    if (canvasRef.current) {
      return canvasRef.current.toDataURL('image/png');
    }
    const rawSvg = getCurrentSvgString();
    if (!rawSvg) return null;

    // Normalize width/height/xmlns so browser Image loader renders reliably
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
    const svgEl = doc.documentElement;
    if (!svgEl.getAttribute('xmlns')) svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const viewBox = (svgEl.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    const width = viewBox.length === 4 && viewBox[2] > 0 ? viewBox[2] : Number(svgEl.getAttribute('width')) || 800;
    const height = viewBox.length === 4 && viewBox[3] > 0 ? viewBox[3] : Number(svgEl.getAttribute('height')) || 520;
    svgEl.setAttribute('width', String(width));
    svgEl.setAttribute('height', String(height));
    const serialized = new XMLSerializer().serializeToString(svgEl);

    return new Promise((resolve) => {
      const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = isDark ? '#0B1020' : '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } else {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }, [block.kind, getCurrentSvgString, isDark]);

  const handleDownloadSvg = () => {
    const svg = getCurrentSvgString();
    if (!svg) {
      onNotify?.('SVG export is not available for this visual.');
      return;
    }
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${safeFileSlug(block.title)}.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.('Downloaded SVG diagram');
  };

  const handleDownloadPng = async () => {
    try {
      const dataUrl = await exportPngDataUrl();
      if (!dataUrl) {
        onNotify?.('Could not generate PNG image from this visual.');
        return;
      }
      triggerDownload(dataUrl, `${safeFileSlug(block.title)}.png`);
      onNotify?.('Downloaded PNG image');
    } catch {
      onNotify?.('PNG export failed in this browser.');
    }
  };

  const handleCopy = async () => {
    try {
      const svg = getCurrentSvgString();
      if (svg) {
        await navigator.clipboard.writeText(svg);
      } else {
        const textSummary = [
          block.title,
          block.caption || '',
          block.keyLabels?.length ? `Labels: ${block.keyLabels.join(', ')}` : '',
          block.kind === 'math_graph'
            ? `Equations: ${block.equations.map((e) => e.expression).join(', ')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');
        await navigator.clipboard.writeText(textSummary);
      }
      setCopied(true);
      onNotify?.(svg ? 'Copied diagram SVG to clipboard' : 'Copied diagram summary');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify?.('Clipboard copy was blocked by the browser.');
    }
  };

  const handlePrint = () => {
    const node = cardRef.current;
    if (!node) {
      window.print();
      return;
    }
    document.body.classList.add('ec-printing-visual');
    node.classList.add('ec-print-target');
    const cleanup = () => {
      document.body.classList.remove('ec-printing-visual');
      node.classList.remove('ec-print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  };

  const handleSave = () => {
    onSaveToLibrary?.(block);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const renderVisualBody = () => {
    if (block.kind === 'notice') {
      return (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium">{block.message}</p>
            {block.fallbackSuggestion && <p className="opacity-85">{block.fallbackSuggestion}</p>}
          </div>
        </div>
      );
    }

    if (block.kind === 'mermaid') {
      return (
        <MermaidVisual
          block={block}
          isDark={isDark}
          showLabels={showLabels}
          onSvgReady={handleSvgReady}
          onRetry={onRegenerate ? () => onRegenerate(block) : undefined}
        />
      );
    }

    if (block.kind === 'svg_template') {
      return (
        <SvgTemplateLibrary
          block={block}
          isDark={isDark}
          showLabels={showLabels}
          onSvgReady={handleSvgReady}
        />
      );
    }

    if (block.kind === 'svg_custom') {
      return (
        <SanitizedSvgVisual
          block={block}
          showLabels={showLabels}
          onSvgReady={handleSvgReady}
        />
      );
    }

    if (block.kind === 'math_graph') {
      return (
        <MathGraphVisual
          block={block}
          isDark={isDark}
          showLabels={showLabels}
          onCanvasReady={handleCanvasReady}
        />
      );
    }

    if (block.kind === 'chemistry') {
      return (
        <ChemistryVisual
          block={block}
          isDark={isDark}
          showLabels={showLabels}
          onSvgReady={handleSvgReady}
        />
      );
    }

    if (block.kind === 'animation') {
      return (
        <AnimationVisual
          block={block}
          isDark={isDark}
          showLabels={showLabels}
          onCanvasReady={handleCanvasReady}
        />
      );
    }

    return (
      <ThreeDModelVisual
        block={block}
        isDark={isDark}
        showLabels={showLabels}
        onCanvasReady={handleCanvasReady}
        onRegisterExporter={handleRegisterExporter}
      />
    );
  };

  const ToolbarButtons = (
    <div className="no-print flex flex-wrap items-center gap-1">
      {block.kind !== 'notice' && block.kind !== 'model_3d' && (
        <>
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out diagram"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Reset zoom"
            aria-label="Reset diagram zoom"
            onClick={() => setZoom(1)}
            className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in diagram"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {block.kind !== 'notice' && (
        <button
          type="button"
          title={showLabels ? 'Hide labels' : 'Show labels'}
          aria-label={showLabels ? 'Hide diagram labels' : 'Show diagram labels'}
          onClick={() => setShowLabels((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{showLabels ? 'Labels' : 'Hidden'}</span>
        </button>
      )}

      {block.kind !== 'notice' && (
        <button
          type="button"
          title={fullscreen ? 'Exit full screen' : 'Full screen'}
          aria-label={fullscreen ? 'Exit full screen diagram' : 'Open diagram full screen'}
          onClick={() => setFullscreen((v) => !v)}
          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      )}

      {(canSvgExport || isCanvasVisual) && (
        <button
          type="button"
          title="Download PNG"
          aria-label="Download PNG"
          onClick={() => void handleDownloadPng()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PNG</span>
        </button>
      )}

      {canSvgExport && (
        <button
          type="button"
          title="Download SVG"
          aria-label="Download SVG"
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          <span>SVG</span>
        </button>
      )}

      {block.kind !== 'notice' && (
        <button
          type="button"
          title="Copy diagram"
          aria-label="Copy diagram"
          onClick={() => void handleCopy()}
          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      )}

      {block.kind !== 'notice' && (
        <button
          type="button"
          title="Print diagram"
          aria-label="Print diagram"
          onClick={handlePrint}
          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>
      )}

      {onSaveToLibrary && block.kind !== 'notice' && (
        <button
          type="button"
          title="Save to library"
          aria-label="Save diagram to library"
          onClick={handleSave}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
            saved
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
        </button>
      )}

      {onDeleteSaved && (
        <button
          type="button"
          title="Remove saved visual"
          aria-label="Remove saved visual"
          onClick={onDeleteSaved}
          className="p-1.5 rounded-md border border-red-500/30 text-red-500 hover:bg-red-500/10"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const cardInner = (
    <figure
      ref={cardRef}
      id={`visual-${printId}`}
      data-visual-kind={block.kind}
      data-visual-title={block.title}
      aria-label={block.altText}
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] overflow-hidden shadow-sm ${
        fullscreen ? 'w-full max-w-5xl max-h-[92vh] flex flex-col' : ''
      }`}
    >
      {/* Header */}
      <figcaption className="flex flex-col gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1020]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-snug">
              {block.title}
            </h4>
            <span className="text-[10px] font-medium text-violet-700 dark:text-violet-300 bg-violet-500/10 border border-violet-500/20 rounded px-1.5 py-0.5 shrink-0">
              {KIND_LABELS[block.kind]}
            </span>
            {block.simplified && (
              <span className="text-[10px] font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded px-1.5 py-0.5 shrink-0">
                Simplified
              </span>
            )}
          </div>
          {block.subject && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {block.subject}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {ToolbarButtons}
          {fullscreen && (
            <button
              type="button"
              aria-label="Close full screen view"
              onClick={() => setFullscreen(false)}
              className="no-print p-1.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </figcaption>

      {/* Canvas / Diagram Area */}
      <div
        className={`relative overflow-auto ${compact ? 'p-3' : 'p-4'} bg-white dark:bg-[#0B1020] ${
          fullscreen ? 'flex-1 min-h-0' : ''
        }`}
      >
        <div
          className="transition-transform origin-top-center duration-150 mx-auto"
          style={
            block.kind === 'model_3d' || block.kind === 'notice'
              ? undefined
              : {
                  transform: `scale(${zoom})`,
                  width: zoom > 1 ? `${Math.round(100 / zoom)}%` : '100%',
                  minWidth: zoom > 1 ? `${Math.round(zoom * 100)}%` : undefined,
                }
          }
        >
          <VisualErrorBoundary onRetry={onRegenerate ? () => onRegenerate(block) : undefined}>
            <Suspense
              fallback={
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                  <span>Loading visualization engine...</span>
                </div>
              }
            >
              {renderVisualBody()}
            </Suspense>
          </VisualErrorBoundary>
        </div>
      </div>

      {/* Caption, Note & Action Footer */}
      {(block.caption || block.conceptualNote || onExplain || onSimplify || onRegenerate) && (
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E1424] space-y-2">
          {block.caption && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {block.caption}
            </p>
          )}
          {block.conceptualNote && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              Note: {block.conceptualNote}
            </p>
          )}
          {block.kind !== 'notice' && (onExplain || onSimplify || onRegenerate) && (
            <div className="no-print flex flex-wrap items-center gap-2 pt-0.5">
              {onExplain && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onExplain(block)}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Explain Diagram
                </button>
              )}
              {onSimplify && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSimplify(block)}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-800 dark:text-violet-200 hover:bg-violet-500/20 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Simplify
                </button>
              )}
              {onRegenerate && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRegenerate(block)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </figure>
  );

  if (fullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Full screen view: ${block.title}`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
        onClick={() => setFullscreen(false)}
      >
        <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
          {cardInner}
        </div>
      </div>
    );
  }

  return cardInner;
};
