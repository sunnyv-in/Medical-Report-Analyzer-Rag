import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, loadJson } from '../server/index.js';
import { parseUploadedReport } from '../server/reportParser.js';

test('Upload parser strips PII lines, extracts CBC terms, and flags unsupported terms', () => {
  const terms = loadJson('source-index.json').terms;
  const rawReport = `
    Patient Name: John Doe
    Age: 34
    Hemoglobin: 13.8 g/dL
    HCT 41.2 %
    Platelets: 150 X 10^3/uL
    Glucose: 98 mg/dL
    MCV 88 fL
  `;

  const parsed = parseUploadedReport({ content: rawReport, filename: 'demo.txt', terms });
  assert.equal(parsed.isUploaded, true);
  assert.equal(parsed.strippedPiiLines, 2);
  assert.deepEqual(
    parsed.rows.map((r) => r.termId),
    ['hgb', 'hct', 'plt', 'glucose', 'mcv']
  );
  assert.equal(parsed.rows.find((r) => r.termId === 'plt')?.unit, 'X 10^3/uL');
  assert.equal(parsed.rows.find((r) => r.termId === 'hct')?.verified, true);
  assert.equal(parsed.rows.find((r) => r.termId === 'glucose')?.verified, false);
});

test('POST /api/parse-report and POST /api/explain-all analyze uploaded report in Hindi', async () => {
  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const parseRes = await fetch(`${baseUrl}/api/parse-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'sample.csv',
        content: 'Term,Value,Unit\nHGB,14.1,g/dL\nHCT,42.0,%\nGlucose,95,mg/dL',
      }),
    });
    assert.equal(parseRes.status, 200);
    const parsed = await parseRes.json();
    assert.equal(parsed.rows.length, 3);

    const summaryRes = await fetch(`${baseUrl}/api/explain-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        termIds: parsed.rows.map((r) => r.termId),
        language: 'hi',
      }),
    });
    assert.equal(summaryRes.status, 200);
    const summary = await summaryRes.json();
    assert.equal(summary.items.length, 3);
    assert.match(summary.items[0].explanation, /[\u0900-\u097F]/);
    assert.equal(summary.items[0].source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
    assert.equal(summary.items[2].mode, 'No verified source available');
    assert.ok(summary.guide);
    assert.match(summary.guide.whatItSays, /[\u0900-\u097F]/);
    assert.match(summary.guide.whomToConsult, /[\u0900-\u097F]/);
    assert.ok(Array.isArray(summary.guide.whatToAvoid) && summary.guide.whatToAvoid.length > 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
