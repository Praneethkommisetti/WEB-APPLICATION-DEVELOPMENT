import type { EssayOutline } from '../types/essaycraft';

export function parseSseBlock(block: string): { eventType: string; dataStr: string } {
  const lines = block.split('\n');
  let eventType = 'message';
  let dataStr = '';
  for (const line of lines) {
    if (line.startsWith('event:')) eventType = line.slice(6).trim();
    else if (line.startsWith('data:')) {
      dataStr += (dataStr ? '\n' : '') + line.slice(5).trim();
    }
  }
  return { eventType, dataStr };
}

export async function readOutlineSseResponse(
  res: Response,
  options?: { signal?: AbortSignal; onProgress?: (stage: string) => void }
): Promise<EssayOutline> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  // Seamless JSON fallback if intermediary or endpoint responds directly with JSON
  if (!contentType.includes('text/event-stream') || !res.body) {
    return (await res.json()) as EssayOutline;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalOutline: EssayOutline | null = null;
  let streamError: string | null = null;
  let streamDone = false;

  const onAbort = () => {
    void reader.cancel().catch(() => {
      // Ignore cancel failure when stream is already closing
    });
  };

  if (options?.signal?.aborted) {
    onAbort();
    try {
      reader.releaseLock();
    } catch {
      // Lock already released
    }
    throw new DOMException('Outline generation cancelled.', 'AbortError');
  }
  options?.signal?.addEventListener('abort', onAbort, { once: true });

  const handleBlock = (block: string) => {
    const trimmed = block.trim();
    if (!trimmed) return;
    const { eventType, dataStr } = parseSseBlock(trimmed);
    if (!dataStr) return;

    let payload: unknown;
    try {
      payload = JSON.parse(dataStr);
    } catch {
      return;
    }

    if (eventType === 'progress') {
      const stage = (payload as { stage?: string }).stage;
      if (stage) options?.onProgress?.(stage);
    } else if (eventType === 'result') {
      finalOutline = payload as EssayOutline;
    } else if (eventType === 'error') {
      streamError = (payload as { error?: string }).error || 'Outline generation failed.';
    }
  };

  try {
    while (true) {
      if (options?.signal?.aborted) {
        throw new DOMException('Outline generation cancelled.', 'AbortError');
      }
      const { done, value } = await reader.read();
      if (done) {
        streamDone = true;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        handleBlock(block);
        if (streamError || finalOutline) break;
      }
      if (streamError || finalOutline) break;
    }

    if (!streamError && !finalOutline && buffer.trim()) {
      handleBlock(buffer);
    }
  } finally {
    options?.signal?.removeEventListener('abort', onAbort);
    if (!streamDone) {
      void reader.cancel().catch(() => {
        // Ignore stream close errors
      });
    }
    try {
      reader.releaseLock();
    } catch {
      // Lock already released
    }
  }

  if (options?.signal?.aborted) {
    throw new DOMException('Outline generation cancelled.', 'AbortError');
  }
  if (streamError) {
    throw new Error(streamError);
  }
  if (!finalOutline) {
    throw new Error('The connection closed before the outline finished generating.');
  }
  return finalOutline;
}
