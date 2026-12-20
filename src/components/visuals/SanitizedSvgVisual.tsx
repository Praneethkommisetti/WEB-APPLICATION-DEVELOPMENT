import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';
import { sanitizeSvgMarkup } from '../../utils/svgSanitize';
import type { SvgCustomVisualBlock } from '../../types/visual';

interface SanitizedSvgVisualProps {
  block: SvgCustomVisualBlock;
  showLabels: boolean;
  onSvgReady?: (svgMarkup: string) => void;
}

export const SanitizedSvgVisual: React.FC<SanitizedSvgVisualProps> = ({
  block,
  showLabels,
  onSvgReady,
}) => {
  const cleanSvg = useMemo(() => {
    const pre = sanitizeSvgMarkup(block.svg);
    if (!pre) return '';
    const purified = DOMPurify.sanitize(pre, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'style', 'image', 'feImage'],
      FORBID_ATTR: ['onload', 'onclick', 'onerror', 'onmouseover', 'onfocus', 'onanimationstart'],
    });
    return purified;
  }, [block.svg]);

  React.useEffect(() => {
    if (cleanSvg) onSvgReady?.(cleanSvg);
  }, [cleanSvg, onSvgReady]);

  if (!cleanSvg) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        This custom vector illustration could not be verified safely. Try regenerating it.
      </div>
    );
  }

  return (
    <div
      className={`w-full flex justify-center [&_svg]:w-full [&_svg]:max-w-[680px] [&_svg]:h-auto ${
        showLabels ? '' : '[&_text]:opacity-0 [&_tspan]:opacity-0'
      }`}
      role="img"
      aria-label={block.altText}
      dangerouslySetInnerHTML={{ __html: cleanSvg }}
    />
  );
};
