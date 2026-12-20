import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_WORKSPACE_STATE, normalizeWorkspaceState } from './workspaceState';

test('normalizeWorkspaceState returns clean defaults for invalid roots', () => {
  assert.deepEqual(normalizeWorkspaceState(null), DEFAULT_WORKSPACE_STATE);
  assert.deepEqual(normalizeWorkspaceState('broken'), DEFAULT_WORKSPACE_STATE);
  assert.deepEqual(normalizeWorkspaceState([1, 2, 3]), DEFAULT_WORKSPACE_STATE);
});

test('normalizeWorkspaceState repairs partial objects and strips corrupt entries without crashing', () => {
  const dirty = {
    theme: 'neon',
    language: '',
    activeModule: 'nonexistent-module',
    activeConversationId: 'missing-id',
    conversations: [
      null,
      { noId: true },
      { id: 'c1', title: 'Valid Session', messages: ['bad-msg', { role: 'user', content: 'Hello' }] },
    ],
    outlines: [{ id: 'o1' }, { bad: true }],
    documents: [{ id: 'd1', wordCount: 'nan' }],
    savedVisuals: [
      null,
      { id: 'v-bad', block: null },
      {
        id: 'v-ok',
        block: { id: 'b1', kind: 'svg_template', templateId: 'human_heart', title: 'Heart', subject: 'Bio', altText: 'Heart' },
      },
    ],
  };

  const clean = normalizeWorkspaceState(dirty);
  assert.equal(clean.theme, 'dark');
  assert.equal(clean.language, 'English');
  assert.equal(clean.activeModule, 'home');
  assert.equal(clean.activeConversationId, null);

  assert.equal(clean.conversations.length, 1);
  assert.equal(clean.conversations[0].id, 'c1');
  assert.equal(clean.conversations[0].messages.length, 1);
  assert.equal(clean.conversations[0].messages[0].content, 'Hello');
  assert.ok(typeof clean.conversations[0].updatedAt === 'string');

  assert.equal(clean.outlines.length, 1);
  assert.deepEqual(clean.outlines[0].sections, []);

  assert.equal(clean.documents.length, 1);
  assert.equal(clean.documents[0].wordCount, 0);

  assert.equal(clean.savedVisuals.length, 1);
  assert.equal(clean.savedVisuals[0].id, 'v-ok');
});

test('normalizeWorkspaceState preserves activeModule and activeConversationId when valid', () => {
  const valid = normalizeWorkspaceState({
    theme: 'light',
    language: 'Spanish',
    activeModule: 'assistant',
    activeConversationId: 'conv-1',
    conversations: [
      {
        id: 'conv-1',
        title: 'Heart Biology',
        mode: 'detailed',
        pinned: true,
        archived: false,
        trashed: false,
        messages: [{ id: 'm1', role: 'user', content: 'Draw heart', createdAt: '2026-01-01T00:00:00.000Z' }],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  });

  assert.equal(valid.theme, 'light');
  assert.equal(valid.language, 'Spanish');
  assert.equal(valid.activeModule, 'assistant');
  assert.equal(valid.activeConversationId, 'conv-1');
  assert.equal(valid.conversations[0].pinned, true);
});
