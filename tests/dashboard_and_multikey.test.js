import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../server/index.js';
import { createHistoryStore } from '../server/historyStore.js';

test('Multi-key Gemini rotation falls through 429 on key 1 and succeeds on key 2', async () => {
  const seenUrls = [];
  const mockFetch = async (url) => {
    seenUrls.push(url);
    if (url.includes('key=rate-limited-key')) {
      return { ok: false, status: 429, json: async () => ({}) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'Hematocrit (HCT) is the amount of whole blood made up of red blood cells.',
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const server = createAppServer({
    fetchImpl: mockFetch,
    env: {
      LLM_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'rate-limited-key',
      GEMINI_API_KEY_2: 'working-second-key',
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.liveModelConfigured, true);
    assert.equal(health.activeProvider, 'gemini');

    const res = await fetch(`${baseUrl}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termId: 'hct' }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.mode, 'AI explanation');
    assert.equal(body.provider, 'gemini');
    assert.equal(seenUrls.length, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Report Dashboard history API saves, lists, and deletes tracked reports', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'med-history-'));
  const historyPath = path.join(tmpDir, 'history.json');
  const historyStore = createHistoryStore(historyPath);

  const server = createAppServer({ historyStore, env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const savedRes = await fetch(`${baseUrl}/api/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportTitle: 'Uploaded Sample (demo.txt)',
        sourceType: 'Uploaded File',
        language: 'hi',
        rows: [
          { termId: 'hct', symbol: 'HCT', name: 'Hematocrit', value: '42.5', unit: '%', verified: true },
          { termId: 'glucose', symbol: 'GLUCOSE', name: 'Glucose', value: '98', unit: 'mg/dL', verified: false },
        ],
      }),
    });
    assert.equal(savedRes.status, 201);
    const saved = await savedRes.json();
    assert.equal(saved.verifiedCount, 1);
    assert.equal(saved.unverifiedCount, 1);

    const listRes = await fetch(`${baseUrl}/api/history`);
    const listData = await listRes.json();
    assert.equal(listData.reports.length, 1);
    assert.equal(listData.reports[0].id, saved.id);

    const delRes = await fetch(`${baseUrl}/api/history/${encodeURIComponent(saved.id)}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    const afterDel = await (await fetch(`${baseUrl}/api/history`)).json();
    assert.equal(afterDel.reports.length, 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
