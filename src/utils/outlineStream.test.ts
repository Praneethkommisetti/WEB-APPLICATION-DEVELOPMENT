import test from 'node:test';
import assert from 'node:assert/strict';
import { readOutlineSseResponse } from './outlineStream';
import type { EssayOutline } from '../types/essaycraft';

const SAMPLE_OUTLINE: EssayOutline = {
  id: 'out-1',
  topic: 'Urban green spaces',
  suggestedTitle: 'Cultivating Resilience',
  wordLimit: 1200,
  essayType: 'Argumentative',
  academicLevel: 'Undergraduate',
  language: 'English',
  tone: 'Academic & Formal',
  citationStyle: 'APA',
  bodyParagraphCount: 3,
  additionalInstructions: '',
  topicExplanation: 'Explores parks and health.',
  essayObjective: 'Argue for green infrastructure.',
  introductionHook: 'City dwellers increasingly trade tree canopy for concrete.',
  backgroundContext: 'Urbanization intensifies both heat stress and mental fatigue.',
  thesisStatement: 'Urban green spaces measurably improve mental health and climate resilience.',
  sections: [],
  conclusionTakeaway: 'Invest in urban canopy.',
  researchSuggestions: ['WHO urban park briefs'],
  createdAt: '2026-12-22T00:00:00.000Z',
  updatedAt: '2026-12-22T00:00:00.000Z',
};

test('readOutlineSseResponse resolves immediately when result event arrives before stream closes', async () => {
  const encoder = new TextEncoder();
  const stages: string[] = [];

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode('event: progress\ndata: {"stage":"Generating..."}\n\n')
      );
      controller.enqueue(
        encoder.encode(`event: result\ndata: ${JSON.stringify(SAMPLE_OUTLINE)}\n\n`)
      );
      // Intentionally do NOT call controller.close() yet to simulate keep-alive open socket
    },
  });

  const res = new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });

  const outline = await readOutlineSseResponse(res, {
    onProgress: (stage) => stages.push(stage),
  });

  assert.equal(outline.id, 'out-1');
  assert.deepEqual(stages, ['Generating...']);
});

test('readOutlineSseResponse rejects cleanly when stream ends without result event', async () => {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode('event: progress\ndata: {"stage":"Starting..."}\n\n')
      );
      controller.close();
    },
  });

  const res = new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });

  await assert.rejects(
    () => readOutlineSseResponse(res),
    /connection closed before the outline finished/i
  );
});

test('readOutlineSseResponse aborts stalled stream when AbortController triggers timeout', async () => {
  const controller = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    start() {
      // Never sends data or closes
    },
  });

  const res = new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });

  setTimeout(() => controller.abort(), 30);

  await assert.rejects(
    () => readOutlineSseResponse(res, { signal: controller.signal }),
    (err: unknown) => err instanceof DOMException && err.name === 'AbortError'
  );
});
