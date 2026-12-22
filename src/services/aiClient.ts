import { getAuthHeader } from '../lib/firebase';
import type {
  AIModeId,
  BrainstormResult,
  EssayOutline,
  GroundedSource,
  KnowledgeMapRecord,
  ProfessorResult,
  ResearchReport,
  VerificationClaim,
  WritingAnalysisResult,
} from '../types/essaycraft';

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === 'AbortError'
    : err instanceof Error && err.name === 'AbortError';
}

function isRetryableError(err: unknown): boolean {
  if (isAbortError(err)) return false;
  if (err instanceof TypeError) return true; // network failure / failed to fetch
  if (err instanceof Error) {
    return /502|503|504|gateway|temporarily unavailable|timed out|network|connection closed/i.test(
      err.message
    );
  }
  return false;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request cancelled.', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Request cancelled.', 'AbortError'));
      },
      { once: true }
    );
  });
}

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const rawText = (await res.text()).trim();
    if (rawText) {
      try {
        const data = JSON.parse(rawText) as { error?: string; message?: string };
        if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
        if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
      } catch {
        // Non-JSON response body
      }
      if (!rawText.startsWith('<')) {
        return rawText.slice(0, 260);
      }
    }
  } catch {
    // fall through to status-based message
  }

  if (res.status === 502) {
    return 'The server gateway lost connection while waiting for the AI response (502). Please retry.';
  }
  if (res.status === 503) {
    return 'The AI service is temporarily unavailable (503). Please try again in a moment.';
  }
  if (res.status === 504) {
    return 'The AI request timed out before finishing (504). Please retry or simplify your instructions.';
  }
  if (res.status === 429) {
    return 'Rate limit reached (429). Please wait a moment and try again.';
  }
  return `Request failed with status ${res.status}.`;
}

async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  options: { timeoutMs?: number; retries?: number; signal?: AbortSignal } = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 55000;
  const maxRetries = options.retries ?? 1;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options.signal?.aborted) {
      throw new DOMException('Request cancelled.', 'AbortError');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort('timeout'), timeoutMs);
    const onExternalAbort = () => controller.abort(options.signal?.reason || 'cancelled');
    options.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (res.ok) return res;

      const message = await parseErrorResponse(res);
      if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
        lastError = new Error(message);
        await delay(700 * (attempt + 1), options.signal);
        continue;
      }
      throw new Error(message);
    } catch (err) {
      if (options.signal?.aborted) {
        throw new DOMException('Request cancelled.', 'AbortError');
      }
      const timedOut = controller.signal.aborted && controller.signal.reason === 'timeout';
      const normalizedError = timedOut
        ? new Error('The AI request timed out. Please retry.')
        : err instanceof Error
          ? err
          : new Error('Network error while contacting the server.');

      lastError = normalizedError;
      if ((timedOut || isRetryableError(normalizedError)) && attempt < maxRetries) {
        await delay(700 * (attempt + 1), options.signal);
        continue;
      }
      throw normalizedError;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Request failed. Please retry.');
}

export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as {
    status: string;
    service: string;
    model: string;
    geminiConfigured: boolean;
    firebaseProjectId: string;
    uptimeSeconds: number;
  };
}

export async function fetchAdminMetrics() {
  const headers = await getAuthHeader();
  const res = await fetch('/api/admin/metrics', { headers });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as {
    authorizedByEnv: boolean;
    service: {
      geminiConfigured: boolean;
      model: string;
      firebaseProjectId: string;
      uptimeSeconds: number;
      nodeVersion: string;
    };
    usage: {
      totalApiRequests: number;
      aiRequests: number;
      aiErrors: number;
      lastError: { time: string; route: string; message: string } | null;
    };
  };
}

export async function streamChat(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  mode: AIModeId;
  language: string;
  attachmentText?: string;
  attachmentName?: string;
  attachmentImageBase64?: string;
  attachmentImageMime?: 'image/png' | 'image/jpeg' | 'image/webp';
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
  onDone: (payload: { sources: GroundedSource[]; searchUsed?: boolean }) => void;
}): Promise<void> {
  const authHeaders = await getAuthHeader();
  const payloadMessages = params.messages
    .map((m) => ({ role: m.role, content: String(m.content || '').trim() }))
    .filter((m) => m.content.length > 0);

  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      messages: payloadMessages,
      mode: params.mode,
      language: params.language,
      attachmentText: params.attachmentText,
      attachmentName: params.attachmentName,
      attachmentImageBase64: params.attachmentImageBase64,
      attachmentImageMime: params.attachmentImageMime,
    }),
    signal: params.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(await parseErrorResponse(res));
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let sawDone = false;
  let sawDelta = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const part of parts) {
        const lines = part.split('\n');
        let eventType = 'message';
        let dataStr = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventType = line.slice(6).trim();
          else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        let payload: {
          text?: string;
          error?: string;
          sources?: GroundedSource[];
          searchUsed?: boolean;
        };
        try {
          payload = JSON.parse(dataStr) as typeof payload;
        } catch {
          continue;
        }
        if (eventType === 'delta' && payload.text) {
          sawDelta = true;
          params.onDelta(payload.text);
        } else if (eventType === 'done') {
          sawDone = true;
          params.onDone({ sources: payload.sources || [], searchUsed: payload.searchUsed });
        } else if (eventType === 'error') {
          throw new Error(payload.error || 'Streaming failed.');
        }
      }
    }

    if (!sawDone && !params.signal?.aborted) {
      if (sawDelta) {
        params.onDone({ sources: [], searchUsed: false });
      } else {
        throw new Error('The AI stream ended before returning a response. Please click Retry.');
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export interface OutlineRequestInput {
  topic: string;
  wordLimit: number;
  essayType: string;
  academicLevel: string;
  language: string;
  tone: string;
  bodyParagraphCount: number;
  citationStyle: string;
  additionalInstructions: string;
}

function parseSseBlock(block: string): { eventType: string; dataStr: string } {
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

export async function generateEssayOutline(
  input: OutlineRequestInput,
  options?: { signal?: AbortSignal; onProgress?: (stage: string) => void }
): Promise<EssayOutline> {
  const authHeaders = await getAuthHeader();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (options?.signal?.aborted) {
      throw new DOMException('Outline generation cancelled.', 'AbortError');
    }

    if (attempt > 1) {
      options?.onProgress?.('Retrying connection to the outline service...');
    }

    try {
      const res = await fetchWithTimeoutAndRetry(
        '/api/ai/outline',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            ...authHeaders,
          },
          body: JSON.stringify({ ...input, stream: true }),
        },
        { timeoutMs: 32000, retries: 0, signal: options?.signal }
      );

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

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';
        for (const block of blocks) {
          handleBlock(block);
          if (streamError) break;
        }
        if (streamError) break;
      }

      if (!streamError && buffer.trim()) {
        handleBlock(buffer);
      }

      if (streamError) {
        throw new Error(streamError);
      }
      if (!finalOutline) {
        throw new Error('The connection closed before the outline finished generating.');
      }
      return finalOutline;
    } catch (err) {
      if (options?.signal?.aborted || isAbortError(err)) {
        throw new DOMException('Outline generation cancelled.', 'AbortError');
      }
      lastError = err;
      if (attempt < maxAttempts && isRetryableError(err)) {
        await delay(800, options?.signal);
        continue;
      }
      throw err instanceof Error ? err : new Error('Unable to generate outline. Please retry.');
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Unable to generate outline. Please retry.');
}

export async function fetchFollowUpSuggestions(input: {
  topic: string;
  context?: string;
  language: string;
  signal?: AbortSignal;
}): Promise<string[]> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/suggestions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        topic: input.topic,
        context: input.context || '',
        language: input.language,
      }),
    },
    { timeoutMs: 32000, retries: 0, signal: input.signal }
  );
  const data = (await res.json()) as { suggestions?: string[] };
  return Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : [];
}

export async function runDeepResearch(input: {
  query: string;
  language: string;
  depth: 'concise' | 'comprehensive';
}): Promise<ResearchReport> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/research',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 55000, retries: 1 }
  );
  return (await res.json()) as ResearchReport;
}

export async function verifyClaims(input: {
  text: string;
  language: string;
}): Promise<{
  claims: VerificationClaim[];
  searchPerformed: boolean;
  sources: GroundedSource[];
  checkedAt: string;
}> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/verify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 55000, retries: 1 }
  );
  return (await res.json()) as {
    claims: VerificationClaim[];
    searchPerformed: boolean;
    sources: GroundedSource[];
    checkedAt: string;
  };
}

export async function runBrainstorm(input: {
  topic: string;
  language: string;
  perspectiveCount?: number;
}): Promise<BrainstormResult> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/brainstorm',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 50000, retries: 1 }
  );
  return (await res.json()) as BrainstormResult;
}

export async function generateKnowledgeMap(input: {
  topic: string;
  language: string;
}): Promise<KnowledgeMapRecord> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/knowledge-map',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 50000, retries: 1 }
  );
  return (await res.json()) as KnowledgeMapRecord;
}

export async function analyzeWriting(input: {
  text: string;
  thesis?: string;
  citationStyle?: string;
  language: string;
}): Promise<WritingAnalysisResult> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/analyze',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 50000, retries: 1 }
  );
  return (await res.json()) as WritingAnalysisResult;
}

export async function askProfessor(input: {
  topic: string;
  level: string;
  language: string;
}): Promise<ProfessorResult> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/professor',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 50000, retries: 1 }
  );
  return (await res.json()) as ProfessorResult;
}

export async function analyzeDocument(input: {
  fileName: string;
  task: 'summarize' | 'key_concepts' | 'outline' | 'study_notes' | 'arguments' | 'questions' | 'qa';
  question?: string;
  content?: string;
  base64Data?: string;
  mimeType?: string;
  language: string;
}): Promise<{ fileName: string; task: string; result: string; analyzedAt: string }> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/document',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 50000, retries: 1 }
  );
  return (await res.json()) as { fileName: string; task: string; result: string; analyzedAt: string };
}

export async function editSectionWithAI(input: {
  action: 'expand' | 'shorten' | 'regenerate' | 'polish' | 'counterargument';
  sectionHeading: string;
  currentText: string;
  essayTopic?: string;
  targetWords?: number;
  language: string;
}): Promise<{ revisedText: string; rationale: string }> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/section-edit',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(input),
    },
    { timeoutMs: 40000, retries: 1 }
  );
  return (await res.json()) as { revisedText: string; rationale: string };
}

export async function generateVisual(input: {
  prompt: string;
  conversationContext?: string;
  previousUserTopic?: string;
  previousVisual?: Record<string, unknown>;
  language: string;
  simplify?: boolean;
  regenerate?: boolean;
  signal?: AbortSignal;
}): Promise<{ text: string; visuals: import('../types/visual').VisualBlock[] }> {
  const authHeaders = await getAuthHeader();
  const res = await fetchWithTimeoutAndRetry(
    '/api/ai/visual',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        prompt: input.prompt,
        conversationContext: input.conversationContext || '',
        previousUserTopic: input.previousUserTopic,
        previousVisual: input.previousVisual,
        language: input.language,
        simplify: Boolean(input.simplify),
        regenerate: Boolean(input.regenerate),
      }),
    },
    { timeoutMs: 42000, retries: 1, signal: input.signal }
  );
  return (await res.json()) as { text: string; visuals: import('../types/visual').VisualBlock[] };
}
