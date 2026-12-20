import assert from 'node:assert/strict';
import test from 'node:test';
import { detectVisualIntent, summarizeVisualsForContext } from './visualIntent';
import { isValidMermaidSyntax, normalizeMermaidCode, sanitizeSvgMarkup } from './svgSanitize';
import { parseMessageWithVisuals, serializeMessageWithVisuals } from './visualSerialization';
import type { VisualBlock } from '../types/visual';

test('detectVisualIntent routes templates, molecules, graphs, flowcharts, mindmaps, and animations accurately', () => {
  assert.equal(detectVisualIntent('Draw a labelled human heart').templateId, 'human_heart');
  assert.equal(detectVisualIntent('Show a plant cell diagram').templateId, 'plant_cell');
  assert.equal(detectVisualIntent('Draw a simple electrical circuit').templateId, 'electrical_circuit');
  assert.equal(detectVisualIntent('Explain photosynthesis with a diagram').templateId, 'photosynthesis');
  assert.equal(detectVisualIntent('Create a neural network architecture diagram').templateId, 'neural_network');

  assert.equal(detectVisualIntent('Plot y = x^2').engineHint, 'math_graph');
  assert.equal(detectVisualIntent('Show a sine wave').engineHint, 'math_graph');

  assert.equal(detectVisualIntent('Create a binary search flowchart').mermaidType, 'flowchart');
  assert.equal(detectVisualIntent('Generate a mind map of artificial intelligence').mermaidType, 'mindmap');

  assert.equal(detectVisualIntent('Show the structure of benzene').moleculeId, 'benzene');
  assert.equal(detectVisualIntent('Show an animation of planetary motion').animationId, 'planetary_motion');
  assert.equal(detectVisualIntent('Show a 3D model of DNA').modelId, 'dna_helix');
});

test('detectVisualIntent handles context-aware follow-ups and simplification requests', () => {
  const explain = detectVisualIntent('Explain the previous diagram', 'Human Heart', true);
  assert.equal(explain.isExplainPreviousVisual, true);
  assert.equal(explain.wantsVisual, false);

  const simplify = detectVisualIntent('Make the diagram simpler', 'Human Heart', true);
  assert.equal(simplify.isSimplifyRequest, true);
  assert.equal(simplify.wantsVisual, true);
  assert.equal(simplify.templateId, 'human_heart');

  const normal = detectVisualIntent('What is the function of the left ventricle?', 'Human Heart', true);
  assert.equal(normal.wantsVisual, false);
});

test('sanitizeSvgMarkup strips scripts, event handlers, foreignObject, and unsafe URLs', () => {
  const dirty = `<svg viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><foreignObject><div>bad</div></foreignObject><a href="javascript:alert(3)"><circle cx="50" cy="50" r="20" onclick="evil()"/></a><a href="#ok"><rect x="1" y="1" width="10" height="10"/></a></svg>`;
  const clean = sanitizeSvgMarkup(dirty);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('foreignObject'));
  assert.ok(!clean.includes('onload'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(clean.includes('<circle'));
  assert.ok(clean.includes('href="#ok"'));
});

test('isValidMermaidSyntax validates headers and rejects script payloads', () => {
  assert.equal(isValidMermaidSyntax('flowchart TD\n  A[Start] --> B[End]'), true);
  assert.equal(isValidMermaidSyntax('mindmap\n  root((AI))\n    ML'), true);
  assert.equal(isValidMermaidSyntax('just plain text'), false);
  assert.equal(isValidMermaidSyntax('flowchart TD\n  click A "javascript:alert(1)"'), false);
});

test('normalizeMermaidCode quotes unquoted flowchart labels and repairs mismatched stadium delimiters', () => {
  const broken =
    'flowchart TD\n  A[Start] --> B[Compare arr(mid) with target]\n  B --> C{mid < target?}\n  C -- No --> NotFound(["Return -1 (Not Found)"])\n  C -- Yes --> Found(["Return mid")';
  const fixed = normalizeMermaidCode(broken);
  assert.ok(fixed.includes('B["Compare arr(mid) with target"]'));
  assert.ok(fixed.includes('C{"mid < target?"}'));
  assert.ok(fixed.includes('NotFound(["Return -1 (Not Found)"])'));
  assert.ok(fixed.includes('Found(["Return mid"])'));
  assert.ok(fixed.includes('A[Start]'));
});

test('visual serialization round-trips cleanly and strips raw markers from visible text', () => {
  const block: VisualBlock = {
    id: 'v-1',
    kind: 'chemistry',
    moleculeId: 'benzene',
    title: 'Benzene Structure',
    subject: 'Chemistry',
    altText: 'Hexagonal aromatic benzene ring',
    formula: 'C₆H₆',
  };
  const serialized = serializeMessageWithVisuals('Here is benzene:', [block]);
  assert.ok(serialized.includes('Here is benzene:'));
  const parsed = parseMessageWithVisuals(serialized);
  assert.equal(parsed.content, 'Here is benzene:');
  assert.equal(parsed.visuals?.length, 1);
  assert.equal(parsed.visuals?.[0].title, 'Benzene Structure');

  const summary = summarizeVisualsForContext(parsed.visuals);
  assert.ok(summary.includes('Benzene Structure'));
});
