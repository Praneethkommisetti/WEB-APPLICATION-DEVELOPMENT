export interface ContextMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ContextSelectionOptions {
  maxMessages?: number;
  maxTotalChars?: number;
  maxSingleMessageChars?: number;
}

const DEFAULT_MAX_MESSAGES = 36;
const DEFAULT_MAX_TOTAL_CHARS = 48_000;
const DEFAULT_MAX_SINGLE_CHARS = 18_000;

function trimMessage(text: string, maxChars: number): string {
  const clean = String(text || '').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 14)}\n...[trimmed]`;
}

/**
 * Selects the most relevant conversation history while respecting API turn and character budgets.
 * - Drops empty/whitespace-only placeholder turns.
 * - Preserves chronological order.
 * - Keeps the latest messages verbatim, and when older turns must be pruned, anchors the
 *   very first user message so early topic references remain intact.
 */
export function selectContextMessages<T extends ContextMessageInput>(
  messages: T[],
  options: ContextSelectionOptions = {}
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const maxMessages = Math.max(1, options.maxMessages ?? DEFAULT_MAX_MESSAGES);
  const maxTotalChars = Math.max(1000, options.maxTotalChars ?? DEFAULT_MAX_TOTAL_CHARS);
  const maxSingleChars = Math.max(200, options.maxSingleMessageChars ?? DEFAULT_MAX_SINGLE_CHARS);

  const normalized = messages
    .map((m) => ({
      role: m.role,
      content: trimMessage(m.content, maxSingleChars),
    }))
    .filter((m) => m.content.length > 0);

  if (normalized.length === 0) return [];

  // Walk backward from the latest message to keep the most recent relevant window
  const chosen: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  let totalChars = 0;

  for (let i = normalized.length - 1; i >= 0; i -= 1) {
    const item = normalized[i];
    if (chosen.length >= maxMessages) break;
    if (chosen.length > 0 && totalChars + item.content.length > maxTotalChars) break;
    chosen.push(item);
    totalChars += item.content.length;
  }

  chosen.reverse();

  // If older history was pruned and the opening user message isn't already included,
  // prepend a concise anchor of the opening user prompt (within budget) when space allows.
  const firstUserIdx = normalized.findIndex((m) => m.role === 'user');
  if (firstUserIdx >= 0 && chosen.length < normalized.length) {
    const firstUser = normalized[firstUserIdx];
    const alreadyPresent = chosen[0]?.role === 'user' && chosen[0]?.content === firstUser.content;
    if (!alreadyPresent) {
      const anchorText = `[Earlier conversation started with]: ${trimMessage(firstUser.content, 600)}`;
      if (totalChars + anchorText.length <= maxTotalChars + 700) {
        if (chosen.length >= maxMessages) {
          // Make room without dropping the newest message
          if (chosen.length > 1) chosen.shift();
        }
        chosen.unshift({ role: 'user', content: anchorText });
      }
    }
  }

  return chosen;
}

/**
 * Builds a compact multi-turn context string for dynamic follow-up question generation.
 */
export function buildSuggestionContext(
  messages: ContextMessageInput[],
  maxChars = 2400
): string {
  const recent = messages
    .filter((m) => m.content.trim().length > 0)
    .slice(-4);
  if (recent.length === 0) return '';
  const joined = recent
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.trim().slice(0, 700)}`)
    .join('\n\n');
  return joined.slice(-maxChars);
}

/**
 * Returns true if the user is submitting the exact same message content that was already
 * just added as the latest user turn within the dedupe window.
 */
export function isDuplicatePendingSubmission(
  lastUserMessage: { content: string; createdAt: string } | undefined,
  candidateText: string,
  nowMs = Date.now(),
  windowMs = 2000
): boolean {
  if (!lastUserMessage) return false;
  if (lastUserMessage.content.trim() !== candidateText.trim()) return false;
  const ts = Date.parse(lastUserMessage.createdAt);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts >= 0 && nowMs - ts < windowMs;
}
