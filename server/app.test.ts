import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from './app.ts';

async function withServer(
  handler: http.RequestListener,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const srv = http.createServer(handler);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
}

test('GET /api/health returns service metadata without exposing API secrets', async () => {
  const app = createApiApp({ attachApiNotFound: true });
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'EssayCraft AI');
    assert.equal(typeof body.geminiConfigured, 'boolean');
    assert.equal(body.firebaseProjectId, 'reliable-hill-4f6vf');
    assert.equal('GEMINI_API_KEY' in body, false);
  });
});

test('AI endpoints return clean 400 validation errors instead of 500 on invalid payloads', async () => {
  const app = createApiApp({ attachApiNotFound: true });
  await withServer(app, async (baseUrl) => {
    const endpoints = [
      '/api/ai/chat',
      '/api/ai/outline',
      '/api/ai/research',
      '/api/ai/verify',
      '/api/ai/brainstorm',
      '/api/ai/knowledge-map',
      '/api/ai/analyze',
      '/api/ai/professor',
      '/api/ai/document',
      '/api/ai/section-edit',
      '/api/ai/suggestions',
      '/api/ai/visual',
    ];
    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 400, `Expected 400 for empty payload at ${ep}, got ${res.status}`);
      const json = (await res.json()) as { error?: string };
      assert.equal(typeof json.error, 'string');
    }
  });
});

test('AI endpoints return 503 with clear setup message when GEMINI_API_KEY is missing', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const app = createApiApp({ attachApiNotFound: true });
    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/ai/outline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: 'Renewable energy storage economics',
          wordLimit: 900,
          essayType: 'Argumentative',
          academicLevel: 'Undergraduate',
          language: 'English',
          tone: 'Academic & Formal',
          bodyParagraphCount: 3,
          citationStyle: 'APA',
          additionalInstructions: '',
        }),
      });
      assert.equal(res.status, 503);
      const json = (await res.json()) as { error?: string };
      assert.match(json.error || '', /GEMINI_API_KEY/i);
    });
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test('GET /api/admin/metrics enforces bearer authentication and unknown /api routes return 404 JSON', async () => {
  const app = createApiApp({ attachApiNotFound: true });
  await withServer(app, async (baseUrl) => {
    const metricsRes = await fetch(`${baseUrl}/api/admin/metrics`);
    assert.equal(metricsRes.status, 401);

    const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
    assert.equal(notFoundRes.status, 404);
    const json = (await notFoundRes.json()) as { error?: string };
    assert.match(json.error || '', /not found/i);
  });
});

test('Compiled Vercel bundle api/index.js loads in pure Node ESM without ERR_MODULE_NOT_FOUND', async () => {
  const apiEntryPath = path.resolve(process.cwd(), 'api/index.js');
  assert.equal(fs.existsSync(apiEntryPath), true, 'api/index.js must be built');

  const mod = (await import(apiEntryPath)) as { default?: http.RequestListener };
  assert.equal(typeof mod.default, 'function');

  await withServer(mod.default!, async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(health.status, 'ok');
    assert.equal(health.firebaseProjectId, 'reliable-hill-4f6vf');

    // Visual template endpoints work directly in compiled Vercel bundle
    const visualRes = await fetch(`${baseUrl}/api/ai/visual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Explain with a diagram how photosynthesis works',
        language: 'English',
      }),
    });
    assert.equal(visualRes.status, 200);
    const visualData = (await visualRes.json()) as { visuals?: Array<{ kind?: string }> };
    assert.equal(Array.isArray(visualData.visuals), true);
    assert.equal(visualData.visuals?.[0]?.kind, 'svg_template');
  });
});
