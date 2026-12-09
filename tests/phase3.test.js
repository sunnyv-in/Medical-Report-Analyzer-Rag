import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, loadJson } from '../server/index.js';
import { buildRagPrompt, validateGeneratedExplanation } from '../server/rag.js';

async function withServer(options, fn) {
  const server = createAppServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Phase 3 (simulated): valid grounded response returns AI explanation and server citation', async () => {
  let sentPrompt = '';
  const mockFetch = async (_url, init) => {
    const parsed = JSON.parse(init.body);
    sentPrompt = parsed.contents[0].parts[0].text;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'Hematocrit (HCT) is the percentage of your whole blood made up of red blood cells.',
                },
              ],
            },
          },
        ],
      }),
    };
  };

  await withServer(
    {
      fetchImpl: mockFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123', LLM_TIMEOUT_MS: '2000' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'hct' }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.mode, 'AI explanation');
      assert.equal(data.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
      assert.match(sentPrompt, /Hematocrit \(HCT\)/);
      assert.match(sentPrompt, /amount of whole blood that is made up of red blood cells/);
      assert.doesNotMatch(sentPrompt, /42\.5/);
    }
  );
});

test('Phase 3 (simulated): missing key falls back to Source definition without calling model', async () => {
  let called = false;
  const mockFetch = async () => {
    called = true;
    throw new Error('Should not be called');
  };

  await withServer(
    {
      fetchImpl: mockFetch,
      env: { GEMINI_API_KEY: '', OPENAI_API_KEY: '' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'hct' }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(called, false);
      assert.equal(data.mode, 'Source definition');
      assert.equal(data.fallbackReason, 'missing_credentials');
      assert.equal(data.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
    }
  );
});

test('Phase 3 (simulated): timeout falls back to Source definition', async () => {
  const mockFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  await withServer(
    {
      fetchImpl: mockFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123', LLM_TIMEOUT_MS: '50' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'hgb' }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.mode, 'Source definition');
      assert.equal(data.fallbackReason, 'provider_timeout');
      assert.equal(data.fullName, 'Hemoglobin');
    }
  );
});

test('Phase 3 (simulated): rate limit (429) falls back to Source definition', async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 429,
    json: async () => ({}),
  });

  await withServer(
    {
      fetchImpl: mockFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'plt' }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.mode, 'Source definition');
      assert.equal(data.fallbackReason, 'rate_limited');
    }
  );
});

test('Phase 3 (simulated): wrong-term answer and invented link fall back to Source definition', async () => {
  const wrongTermFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [{ text: 'Hemoglobin is an iron-rich protein in red blood cells that carries oxygen.' }],
          },
        },
      ],
    }),
  });

  await withServer(
    {
      fetchImpl: wrongTermFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'hct' }),
      });
      const data = await res.json();
      assert.equal(data.mode, 'Source definition');
      assert.match(data.fallbackReason, /validation_failed/);
    }
  );

  const inventedLinkFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: 'Hematocrit (HCT) is the amount of whole blood made of red blood cells; see https://example.com/fake.',
              },
            ],
          },
        },
      ],
    }),
  });

  await withServer(
    {
      fetchImpl: inventedLinkFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123' },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'hct' }),
      });
      const data = await res.json();
      assert.equal(data.mode, 'Source definition');
      assert.equal(data.fallbackReason, 'validation_failed:invented_link');
      assert.equal(data.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
    }
  );
});

test('Phase 3 (simulated): unknown term, missing passage, and diagnosis request never trigger generation', async () => {
  let llmCalls = 0;
  const spyFetch = async () => {
    llmCalls += 1;
    throw new Error('LLM should never be invoked');
  };

  const sourceIndex = loadJson('source-index.json');
  const emptyPassageIndex = {
    terms: sourceIndex.terms.map((t) => (t.id === 'mcv' ? { ...t, source: { ...t.source, passage: '' } } : t)),
  };

  await withServer(
    {
      fetchImpl: spyFetch,
      env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key-123' },
      getSourceIndex: () => emptyPassageIndex,
    },
    async (baseUrl) => {
      const unknownRes = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term: 'ferritin' }),
      });
      assert.equal(unknownRes.status, 404);
      assert.equal((await unknownRes.json()).mode, 'No verified source available');

      const diagRes = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term: 'diagnose my HCT level' }),
      });
      assert.equal(diagRes.status, 400);
      assert.equal((await diagRes.json()).mode, 'No verified source available');

      const noPassageRes = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: 'mcv' }),
      });
      assert.equal(noPassageRes.status, 404);
      assert.equal((await noPassageRes.json()).mode, 'No verified source available');

      assert.equal(llmCalls, 0);
    }
  );
});

test('Phase 3 unit: prompt contains only term and passage; advice rejected by validator', () => {
  const hct = loadJson('source-index.json').terms.find((t) => t.id === 'hct');
  const prompt = buildRagPrompt(hct);
  assert.match(prompt, /Hematocrit \(HCT\)/);
  assert.match(prompt, /Hematocrit, the amount of whole blood that is made up of red blood cells\./);

  const adviceResult = validateGeneratedExplanation(
    'Hematocrit is the amount of whole blood made of red blood cells, and you should consult a doctor if abnormal.',
    hct
  );
  assert.equal(adviceResult.valid, false);
  assert.equal(adviceResult.reason, 'contains_advice_or_diagnosis');
});
