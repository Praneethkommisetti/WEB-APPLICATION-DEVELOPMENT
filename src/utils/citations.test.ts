import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBibliography, formatCitation } from './citations.ts';

test('formatCitation handles APA, MLA, Chicago, IEEE, and Harvard without inventing missing metadata', () => {
  const sample = {
    id: 'c1',
    author: 'Smith, J.',
    year: '',
    title: 'Academic Writing Structures',
    publisher: '',
    url: 'https://example.org/paper',
  };

  assert.equal(
    formatCitation(sample, 'APA'),
    'Smith, J. (n.d.). Academic Writing Structures. https://example.org/paper'
  );
  assert.ok(formatCitation(sample, 'MLA').includes('n.d.'));
  assert.ok(formatCitation(sample, 'Chicago').includes('"Academic Writing Structures."'));
  assert.ok(formatCitation(sample, 'IEEE').includes('[Online]. Available: https://example.org/paper'));
  assert.ok(formatCitation(sample, 'Harvard').includes("Available at: https://example.org/paper"));
});

test('formatBibliography numbers IEEE references and omits empty output', () => {
  assert.equal(formatBibliography([], 'APA'), '');
  const bib = formatBibliography(
    [
      { id: '1', author: 'Lee, A.', year: '2024', title: 'First Study', publisher: 'Press', url: '' },
      { id: '2', author: 'Patel, R.', year: '2025', title: 'Second Study', publisher: '', url: '' },
    ],
    'IEEE'
  );
  assert.ok(bib.startsWith('[1] Lee, A.'));
  assert.ok(bib.includes('\n\n[2] Patel, R.'));
});
