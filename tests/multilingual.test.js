import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, loadJson } from '../server/index.js';
import { buildRagPrompt, SUPPORTED_LANGUAGES } from '../server/rag.js';

test('Multilingual: all 6 terms have reviewed translations across English, Hindi, Punjabi, Bengali, Tamil, and Spanish', async () => {
  const sourceIndex = loadJson('source-index.json');
  const langCodes = Object.keys(SUPPORTED_LANGUAGES);
  assert.deepEqual(langCodes, ['en', 'hi', 'pa', 'bn', 'ta', 'es']);

  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    for (const term of sourceIndex.terms) {
      for (const code of langCodes) {
        const res = await fetch(`${baseUrl}/api/explain`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ termId: term.id, language: code }),
        });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.language, code);
        assert.equal(body.mode, 'Source definition');
        assert.ok(body.explanation.length > 10);
        assert.match(body.explanation, SUPPORTED_LANGUAGES[code].scriptRegex);
        assert.equal(body.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Multilingual RAG: live prompt requests target language and validator catches wrong script fallback', async () => {
  const hct = loadJson('source-index.json').terms.find((t) => t.id === 'hct');
  const promptHi = buildRagPrompt(hct, 'hi');
  assert.match(promptHi, /in Hindi/i);

  const wrongScriptFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [{ text: 'Hematocrit is the percentage of red blood cells in whole blood.' }],
          },
        },
      ],
    }),
  });

  const server = createAppServer({
    fetchImpl: wrongScriptFetch,
    env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123' },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termId: 'hct', language: 'pa' }),
    });
    const body = await res.json();
    assert.equal(body.mode, 'Source definition');
    assert.equal(body.fallbackReason, 'validation_failed:wrong_language_script');
    assert.match(body.explanation, /[\u0A00-\u0A7F]/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
