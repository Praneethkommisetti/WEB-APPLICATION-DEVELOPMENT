import type { VisualBlock } from '../types/visual';

const VISUAL_BLOCK_OPEN = '<!--ESSAYCRAFT_VISUALS:';
const VISUAL_BLOCK_CLOSE = ':END_ESSAYCRAFT_VISUALS-->';

/**
 * Serializes structured visual blocks cleanly into a non-visual comment suffix when
 * writing to Firestore (so existing deployed firestore.rules message field allowlists
 * remain 100% satisfied without permission errors).
 */
export function serializeMessageWithVisuals(text: string, visuals?: VisualBlock[]): string {
  const cleanText = String(text || '').trim();
  if (!visuals || visuals.length === 0) return cleanText;
  try {
    const encoded = JSON.stringify(visuals);
    // Keep total well within Firestore 40,000-char rule limit
    if (cleanText.length + encoded.length + 64 > 39_000) {
      return cleanText;
    }
    return `${cleanText}\n\n${VISUAL_BLOCK_OPEN}${encoded}${VISUAL_BLOCK_CLOSE}`;
  } catch {
    return cleanText;
  }
}

/**
 * Extracts serialized VisualBlock[] from a Firestore-stored message string and returns
 * clean user-facing Markdown text with zero raw JSON or comment markers exposed.
 */
export function parseMessageWithVisuals(raw: string): {
  content: string;
  visuals?: VisualBlock[];
} {
  const str = String(raw || '');
  const openIdx = str.indexOf(VISUAL_BLOCK_OPEN);
  if (openIdx < 0) {
    return { content: str };
  }
  const closeIdx = str.indexOf(VISUAL_BLOCK_CLOSE, openIdx + VISUAL_BLOCK_OPEN.length);
  if (closeIdx < 0) {
    return { content: str.slice(0, openIdx).trim() };
  }
  const content = str.slice(0, openIdx).trim();
  const jsonSlice = str.slice(openIdx + VISUAL_BLOCK_OPEN.length, closeIdx);
  try {
    const parsed = JSON.parse(jsonSlice);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { content, visuals: parsed as VisualBlock[] };
    }
  } catch {
    // Ignore corrupt metadata; still return clean text without raw JSON
  }
  return { content };
}
