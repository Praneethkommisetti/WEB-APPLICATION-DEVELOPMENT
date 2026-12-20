import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePasswordStrength } from './passwordStrength';

test('evaluatePasswordStrength handles empty and weak passwords', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.ok(evaluatePasswordStrength('abc').score <= 1);
});

test('evaluatePasswordStrength scores strong complex passwords highly', () => {
  const res = evaluatePasswordStrength('Craft!2026Scholar');
  assert.equal(res.score, 4);
  assert.equal(res.label, 'Very strong');
  assert.equal(res.feedback.length, 0);
});
