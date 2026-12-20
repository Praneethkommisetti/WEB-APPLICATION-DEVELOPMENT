/**
 * Strict, regex/allowlist-based SVG sanitizer safe to run in both Node.js (server validation)
 * and browsers (paired with DOMPurify during rendering).
 * Removes executable elements, inline event handlers, foreignObject HTML bridges,
 * external resource links, and unsafe URI schemes.
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let svg = rawSvg.trim();

  // Extract first <svg ...>...</svg> block if wrapped in prose/fences
  const fenced = svg.match(/```(?:svg|xml)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) svg = fenced[1].trim();
  const match = svg.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return '';
  svg = match[0];

  // Strip dangerous tags and their entire contents
  const blockedWithContent = [
    'script',
    'foreignObject',
    'iframe',
    'object',
    'embed',
    'audio',
    'video',
    'style',
    'link',
    'meta',
    'base',
    'animate',
    'animateMotion',
    'animateTransform',
    'set',
    'image',
    'feImage',
  ];
  for (const tag of blockedWithContent) {
    const paired = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, 'gi');
    const selfClosing = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    svg = svg.replace(paired, '').replace(selfClosing, '');
  }

  // Strip HTML comments & XML processing instructions
  svg = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '');

  // Strip all inline event handlers (on*="...", on*='...', on*=...)
  svg = svg.replace(/\s+on[a-zA-Z0-9_-]*\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip href/xlink:href attributes pointing outside internal fragment (#id) anchors
  svg = svg.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (_full, d?: string, s?: string, u?: string) => {
      const val = (d ?? s ?? u ?? '').trim();
      if (val.startsWith('#')) return ` href="${val.replace(/"/g, '')}"`;
      return '';
    }
  );

  // Strip javascript:, vbscript:, or data: inside style attributes / url(...)
  svg = svg.replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
  svg = svg.replace(/\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (_full, d?: string, s?: string) => {
    const val = d ?? s ?? '';
    if (/javascript:|vbscript:|expression\s*\(|@import|url\s*\(/i.test(val)) return '';
    return ` style="${val.replace(/"/g, '')}"`;
  });

  // Ensure XML namespace and responsive box exist
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return svg;
}

export function isValidMermaidSyntax(code: string): boolean {
  const clean = String(code || '').trim();
  if (clean.length < 8 || clean.length > 15000) return false;
  if (/<script|javascript:|click\s+\w+\s+["']?javascript:/i.test(clean)) return false;
  return /^(flowchart|graph|mindmap|sequenceDiagram|classDiagram|stateDiagram|stateDiagram-v2|erDiagram|pie|gitGraph|timeline|gantt)\b/m.test(
    clean
  );
}

/**
 * Safely wraps unquoted Mermaid flowchart/graph node labels containing special parser
 * characters like parentheses, brackets, comparison operators, or math symbols in double quotes.
 * Preserves already-quoted labels and skips mindmap/sequence/ER syntax where quotes differ.
 */
export function normalizeMermaidCode(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!/^(flowchart|graph)\b/m.test(trimmed)) return trimmed;

  const lines = trimmed.split('\n');
  return lines
    .map((line, idx) => {
      if (idx === 0 || /^\s*(subgraph|end|style|classDef|class|linkStyle|%%)/i.test(line)) {
        return line;
      }
      // Fix mismatched stadium delimiters: ID(["text") -> ID(["text"]) and ID("text"]) -> ID(["text"])
      let out = line.replace(
        /(\b[A-Za-z_][A-Za-z0-9_]*)\(\[("[^"]*")\)(?!\])/g,
        '$1([$2])'
      );
      out = out.replace(
        /(\b[A-Za-z_][A-Za-z0-9_]*)\(\[([^\]"]+)\)(?=\s*(?:--|;|===|$))/g,
        (_m, id: string, inner: string) => `${id}(["${inner.trim().replace(/"/g, "'")}"])`
      );
      out = out.replace(
        /(\b[A-Za-z_][A-Za-z0-9_]*)\(("[^"]*")\]\)/g,
        '$1([$2])'
      );
      // Quote rectangular labels: ID[label with (parens) or = or < or []]
      out = out.replace(
        /(\b[A-Za-z_][A-Za-z0-9_]*)\[(?!\s*")([^\]]+)\]/g,
        (_m, id: string, inner: string) => {
          const clean = inner.trim();
          if (clean.startsWith('[') && clean.endsWith(']')) return _m;
          if (/^[("']/.test(clean) && /[)"']$/.test(clean)) return _m;
          if (/[()[\]{}<>=:/,+*]/.test(clean)) {
            return `${id}["${clean.replace(/"/g, "'")}"]`;
          }
          return _m;
        }
      );
      // Quote decision diamond labels: ID{label with (parens) or < or > or =}
      out = out.replace(
        /(\b[A-Za-z_][A-Za-z0-9_]*)\{(?!\s*")([^}]+)\}/g,
        (_m, id: string, inner: string) => {
          const clean = inner.trim();
          if (/[()[\]<>:=,/+*]/.test(clean)) {
            return `${id}{"${clean.replace(/"/g, "'")}"}`;
          }
          return _m;
        }
      );
      return out;
    })
    .join('\n');
}
