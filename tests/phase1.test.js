import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.js';

test('Phase 1: sample report has HCT and /api/explain returns verified hematocrit source', async () => {
  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Medical Report Analyzer Using RAG/);

    const reportRes = await fetch(`${baseUrl}/api/report`);
    assert.equal(reportRes.status, 200);
    const report = await reportRes.json();
    assert.match(report.reportBadge, /Fictional/i);
    assert.ok(Array.isArray(report.rows));
    const hctRow = report.rows.find((r) => r.termId === 'hct');
    assert.ok(hctRow, 'Expected HCT row in sample report');

    const explainRes = await fetch(`${baseUrl}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termId: 'hct' }),
    });
    assert.equal(explainRes.status, 200);
    const explain = await explainRes.json();
    assert.equal(explain.termId, 'hct');
    assert.equal(explain.abbreviation, 'HCT');
    assert.equal(explain.fullName, 'Hematocrit');
    assert.equal(explain.mode, 'Source definition');
    assert.match(explain.explanation, /red blood cells/i);
    assert.match(explain.source.passage, /Hematocrit, the amount of whole blood that is made up of red blood cells\./);
    assert.equal(explain.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
