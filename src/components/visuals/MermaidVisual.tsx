import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import DOMPurify from 'dompurify';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';
import type { MermaidVisualBlock } from '../../types/visual';
import { normalizeMermaidCode } from '../../utils/svgSanitize';

interface MermaidVisualProps {
  block: MermaidVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onSvgReady?: (svgMarkup: string) => void;
  onRetry?: () => void;
}

export const MermaidVisual: React.FC<MermaidVisualProps> = ({
  block,
  isDark,
  showLabels,
  onSvgReady,
  onRetry,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svgHtml, setSvgHtml] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const renderDiagram = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'default',
          fontFamily: 'Inter, system-ui, sans-serif',
          flowchart: { curve: 'basis' },
          mindmap: { padding: 14 },
          themeVariables: isDark
            ? {
                primaryColor: '#312E81',
                primaryTextColor: '#F8FAFC',
                primaryBorderColor: '#8B5CF6',
                lineColor: '#38BDF8',
                secondaryColor: '#0F172A',
                tertiaryColor: '#1E293B',
                background: '#0B1020',
                fontSize: '13px',
              }
            : {
                primaryColor: '#EDE9FE',
                primaryTextColor: '#0F172A',
                primaryBorderColor: '#7C3AED',
                lineColor: '#0284C7',
                secondaryColor: '#F1F5F9',
                tertiaryColor: '#E2E8F0',
                background: '#FFFFFF',
                fontSize: '13px',
              },
        });

        const renderId = `ec-mm-${reactId}-${Date.now()}`;
        const codeToRender = normalizeMermaidCode(block.code);
        const { svg } = await mermaid.render(renderId, codeToRender);
        const cleanSvg = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
          FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
          FORBID_ATTR: ['onload', 'onclick', 'onerror', 'onmouseover', 'onfocus'],
        });

        if (!cancelled) {
          if (!cleanSvg.includes('<svg')) {
            throw new Error('Empty diagram output.');
          }
          setSvgHtml(cleanSvg);
          onSvgReady?.(cleanSvg);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          // Clean up any stray error element Mermaid attaches to document.body
          document.querySelectorAll('[id^="dec-mm-"], [id^="ec-mm-"]').forEach((el) => {
            if (!el.closest('.ec-mermaid-host')) el.remove();
          });
          setError(
            err instanceof Error
              ? `Diagram syntax issue: ${err.message.slice(0, 140)}`
              : 'Could not render this diagram.'
          );
          setLoading(false);
        }
      }
    };

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [block.code, isDark, reactId, onSvgReady]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
        <span>Rendering {block.diagramType} diagram...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-700 dark:text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="inline-flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-white font-medium hover:bg-amber-500 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Regenerate
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`ec-mermaid-host w-full flex justify-center overflow-x-auto [&_svg]:max-w-full [&_svg]:h-auto ${
        showLabels ? '' : '[&_text]:opacity-0 [&_tspan]:opacity-0'
      }`}
      role="img"
      aria-label={block.altText}
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
};
