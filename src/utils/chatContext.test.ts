import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSuggestionContext,
  isDuplicatePendingSubmission,
  selectContextMessages,
} from './chatContext';

test('selectContextMessages preserves chronological order and drops empty turns', () => {
  const result = selectContextMessages([
    { role: 'user', content: 'First topic: climate policy' },
    { role: 'assistant', content: '   ' },
    { role: 'assistant', content: 'Here are 3 points on climate policy.' },
    { role: 'user', content: 'Explain the second point.' },
  ]);
  assert.equal(result.length, 3);
  assert.equal(result[0].content, 'First topic: climate policy');
  assert.equal(result[2].content, 'Explain the second point.');
});

test('selectContextMessages anchors opening user prompt when long threads are trimmed', () => {
  const messages = Array.from({ length: 24 }, (_, idx) => ({
    role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: idx === 0 ? 'Original research question on urban heat islands' : `Message number ${idx} content.`,
  }));
  const result = selectContextMessages(messages, { maxMessages: 6, maxTotalChars: 4000 });
  assert.equal(result.length, 6);
  assert.match(result[0].content, /Original research question on urban heat islands/);
  assert.equal(result[result.length - 1].content, 'Message number 23 content.');
});

test('selectContextMessages respects maxTotalChars budget', () => {
  const result = selectContextMessages(
    [
      { role: 'user', content: 'a'.repeat(500) },
      { role: 'assistant', content: 'b'.repeat(500) },
      { role: 'user', content: 'c'.repeat(500) },
      { role: 'assistant', content: 'd'.repeat(500) },
    ],
    { maxMessages: 20, maxTotalChars: 1100 }
  );
  // Latest two fit within 1100 chars, plus anchor of opening user prompt
  assert.ok(result.some((m) => m.content === 'd'.repeat(500)));
  assert.ok(result.length <= 3);
});

test('buildSuggestionContext formats recent multi-turn exchanges compactly', () => {
  const ctx = buildSuggestionContext([
    { role: 'user', content: 'Define photosynthesis.' },
    { role: 'assistant', content: 'Plants convert sunlight into chemical energy.' },
    { role: 'user', content: 'Explain the second stage.' },
  ]);
  assert.match(ctx, /User: Define photosynthesis\./);
  assert.match(ctx, /Assistant: Plants convert sunlight/);
  assert.match(ctx, /User: Explain the second stage\./);
});

test('isDuplicatePendingSubmission catches rapid double submits only', () => {
  const now = 1_000_000;
  assert.equal(
    isDuplicatePendingSubmission(
      { content: 'Give more examples', createdAt: new Date(now - 500).toISOString() },
      'Give more examples',
      now
    ),
    true
  );
  assert.equal(
    isDuplicatePendingSubmission(
      { content: 'Give more examples', createdAt: new Date(now - 5000).toISOString() },
      'Give more examples',
      now
    ),
    false
  );
  assert.equal(
    isDuplicatePendingSubmission(
      { content: 'Explain that again', createdAt: new Date(now - 200).toISOString() },
      'Make it shorter',
      now
    ),
    false
  );
});
