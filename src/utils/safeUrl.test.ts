import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeHttpUrl, stripUnsafeHtmlTags } from './safeUrl.ts';

test('getSafeHttpUrl accepts http/https URLs and blocks unsafe schemes', () => {
  assert.equal(getSafeHttpUrl('https://example.edu/source'), 'https://example.edu/source');
  assert.equal(getSafeHttpUrl('http://example.org/a?b=1'), 'http://example.org/a?b=1');
  assert.equal(getSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(getSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(getSafeHttpUrl(''), null);
  assert.equal(getSafeHttpUrl(undefined), null);
});

test('stripUnsafeHtmlTags removes script tags, inline handlers, and javascript URIs', () => {
  const dirty = '<p onclick="alert(1)">Hello<script>evil()</script><a href="javascript:bad()">Link</a></p>';
  const clean = stripUnsafeHtmlTags(dirty);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('onclick='));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(clean.includes('Hello'));
});
