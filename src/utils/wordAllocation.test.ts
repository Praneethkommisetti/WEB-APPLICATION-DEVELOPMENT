import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateWordCounts,
  normalizeSectionAllocations,
  countWords,
  estimateReadingMinutes,
} from './wordAllocation';
import { ESSAY_TYPES } from '../types/essaycraft';

test('allocateWordCounts sums strictly to requested total across all essay types and limits', () => {
  const limits = [350, 500, 777, 1000, 1234, 1500, 2500, 4001];
  for (const type of ESSAY_TYPES) {
    for (const total of limits) {
      for (const bodyCount of [2, 3, 4, 5]) {
        const result = allocateWordCounts(total, bodyCount, type);
        const sum = result.reduce((a, b) => a + b, 0);
        assert.equal(sum, total, `Failed exact sum for ${type} ${total}w ${bodyCount} bodies`);
        assert.ok(result.every((n) => n > 0), 'Every section must receive positive words');
      }
    }
  }
});

test('normalizeSectionAllocations forces AI weights to sum strictly to target wordLimit', () => {
  const sections = [
    { role: 'introduction' as const, allocatedWords: 150 },
    { role: 'body' as const, allocatedWords: 320 },
    { role: 'body' as const, allocatedWords: 290 },
    { role: 'body' as const, allocatedWords: 310 },
    { role: 'conclusion' as const, allocatedWords: 145 },
  ];
  const normalized = normalizeSectionAllocations(sections, 1200);
  const sum = normalized.reduce((acc, s) => acc + s.allocatedWords, 0);
  assert.equal(sum, 1200);
});

test('countWords strips HTML tags and counts tokens accurately', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('<h2>Urban Green Spaces</h2><p>Access improves well-being.</p>'), 6);
});

test('estimateReadingMinutes scales at 225 wpm', () => {
  assert.equal(estimateReadingMinutes(0), 0);
  assert.equal(estimateReadingMinutes(100), 1);
  assert.equal(estimateReadingMinutes(450), 2);
  assert.equal(estimateReadingMinutes(451), 3);
});
