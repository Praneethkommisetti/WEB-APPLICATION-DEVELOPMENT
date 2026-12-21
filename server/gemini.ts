import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-helium';
const FAST_MODEL = 'gemini-3.5-flash-lite';

export interface ServerSource {
  title: string;
  url: string;
  publisher?: string;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() && key.trim() !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'The Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in your environment secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getModelName(): string {
  return MODEL;
}

export function getFastModelName(): string {
  return FAST_MODEL;
}

/**
 * Runs an async operation with a hard timeout so requests never hang indefinitely.
 */
export async function runWithTimeout<T>(promise: Promise<T>, timeoutMs = 55000, label = 'AI request'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)} seconds. Please retry.`) as Error & {
            statusCode?: number;
          };
          err.statusCode = 504;
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isRetryableError(error: unknown): boolean {
  const errObj = error as { status?: number; statusCode?: number; message?: string; name?: string };
  const status = errObj?.statusCode || errObj?.status || 0;
  const msg = (errObj?.message || '').toLowerCase();
  if (status === 502 || status === 503 || status === 504) return true;
  if (msg.includes('gemini_api_key') || msg.includes('api_key_invalid') || msg.includes('permission_denied')) {
    return false;
  }
  return (
    msg.includes('bad gateway') ||
    msg.includes('service unavailable') ||
    msg.includes('gateway timeout') ||
    msg.includes('temporarily') ||
    msg.includes('overloaded') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('empty response') ||
    msg.includes('could not parse structured data') ||
    msg.includes('unexpected end of json')
  );
}

export function isRateOrQuotaError(error: unknown): boolean {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj?.statusCode || errObj?.status || 0;
  const msg = (errObj?.message || '').toLowerCase();
  return status === 429 || msg.includes('resource_exhausted') || msg.includes('quota');
}

/**
 * Retries transient upstream Gemini/network/parse failures once with short exponential backoff.
 */
export async function withRetry<T>(fn: () => Promise<T>, retries = 1, baseDelayMs = 700): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries && isRetryableError(err)) {
        await new Promise((r) => setTimeout(r, baseDelayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Attempts the primary model first and falls back to the fast Gemini model if the primary
 * model hits rate limits, quota exhaustion, timeouts, or transient availability errors.
 */
export async function withModelFallback<T>(runForModel: (modelName: string) => Promise<T>): Promise<T> {
  const primary = getModelName();
  const fast = getFastModelName();
  try {
    return await runForModel(primary);
  } catch (err) {
    if (fast && fast !== primary && (isRetryableError(err) || isRateOrQuotaError(err))) {
      return await runForModel(fast);
    }
    throw err;
  }
}

export function extractSafeSources(steps: unknown): ServerSource[] {
  const seen = new Set<string>();
  const out: ServerSource[] = [];
  if (!Array.isArray(steps)) return out;

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as { type?: string; content?: unknown[] };
    if (typedStep.type !== 'model_output' || !Array.isArray(typedStep.content)) continue;

    for (const block of typedStep.content) {
      if (!block || typeof block !== 'object') continue;
      const typedBlock = block as { type?: string; annotations?: unknown[] };
      if (typedBlock.type !== 'text' || !Array.isArray(typedBlock.annotations)) continue;

      for (const ann of typedBlock.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const typedAnn = ann as { type?: string; url?: string; title?: string };
        if (typedAnn.type !== 'url_citation' || typeof typedAnn.url !== 'string') continue;

        try {
          const parsed = new URL(typedAnn.url);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
          if (seen.has(parsed.href)) continue;
          seen.add(parsed.href);
          out.push({
            title: (typedAnn.title && typedAnn.title.trim()) || parsed.hostname,
            url: parsed.href,
            publisher: parsed.hostname.replace(/^www\./, ''),
          });
        } catch {
          // Skip invalid URLs
        }
      }
    }
  }
  return out;
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('The AI service returned an empty response.');

  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse structured data from the AI response.');
  }
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const status = errObj?.statusCode || errObj?.status || 500;
  const rawMessage = errObj?.message || 'Unexpected AI service error.';
  const lower = rawMessage.toLowerCase();

  if (status === 503 && rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 503, message: rawMessage };
  }
  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    status === 401 ||
    status === 403
  ) {
    return {
      status: 503,
      message: 'The server Gemini API key was rejected or lacks permission. Verify GEMINI_API_KEY in environment secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (status === 504 || lower.includes('timed out') || lower.includes('deadline_exceeded')) {
    return {
      status: 504,
      message: 'The AI request took too long and timed out. Please click Retry.',
    };
  }
  if (lower.includes('fetch failed') || lower.includes('econnreset') || lower.includes('bad gateway') || status === 502) {
    return {
      status: 502,
      message: 'Temporary connection issue communicating with the AI service. Please click Retry.',
    };
  }
  if (lower.includes('empty response') || lower.includes('could not parse structured data')) {
    return {
      status: 502,
      message: 'The AI returned an incomplete response. Please click Retry.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage.slice(0, 320),
  };
}

export const MODE_SYSTEM_INSTRUCTIONS: Record<
  string,
  { text: string; useSearch: boolean; thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' }
> = {
  quick: {
    text: 'Provide a concise, crisp, direct academic answer. Prioritize clarity and actionable key points.',
    useSearch: false,
    thinkingLevel: 'low',
  },
  detailed: {
    text: 'Provide a thorough, well-structured academic explanation with clear headings, concrete examples, logical progression, and key takeaways. Use Markdown tables or LaTeX math ($...$ / $$...$$) where helpful.',
    useSearch: false,
    thinkingLevel: 'medium',
  },
  research: {
    text: 'Act as a rigorous academic research assistant. Ground claims using Google Search when available. Clearly distinguish sourced facts from interpretation, compare perspectives, note uncertainty or limitations, and never fabricate citations, DOIs, or publication dates.',
    useSearch: true,
    thinkingLevel: 'medium',
  },
  brainstorm: {
    text: 'Act as a creative academic brainstorming partner. Generate diverse perspectives, original essay angles, compelling thesis statements, provocative counterarguments, and concrete illustrative examples.',
    useSearch: false,
    thinkingLevel: 'low',
  },
  critical: {
    text: 'Perform a deep critical analysis. Interrogate underlying assumptions, evaluate evidence strength, identify potential logical fallacies, explore strong counterarguments, and weigh competing frameworks.',
    useSearch: false,
    thinkingLevel: 'high',
  },
  outline: {
    text: 'Structure ideas into a clear, logical essay outline with introduction hook, context, arguable thesis, body arguments with evidence slots, counterargument/rebuttal, transitions, and conclusion takeaway.',
    useSearch: false,
    thinkingLevel: 'low',
  },
  verify: {
    text: 'Act as an evidence-based fact checker. Break statements into discrete factual claims, distinguish facts from opinions, check against search results when available, highlight contradictions or potentially outdated info, and never invent sources or confidence percentages.',
    useSearch: true,
    thinkingLevel: 'medium',
  },
  study: {
    text: 'Act as a patient Socratic tutor. Break complex ideas into clear step-by-step lessons, use intuitive analogies, and end with 2-3 quick comprehension questions so the student builds independent mastery.',
    useSearch: false,
    thinkingLevel: 'low',
  },
  simplified: {
    text: 'Explain the topic in plain, accessible everyday language suitable for someone encountering it for the first time, avoiding unnecessary jargon.',
    useSearch: false,
    thinkingLevel: 'minimal',
  },
  professional: {
    text: 'Write with polished scholarly precision, cohesive transitions, balanced tone, and publication-grade clarity while preserving the user’s core intent.',
    useSearch: false,
    thinkingLevel: 'medium',
  },
};
