import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, loadJson } from '../server/index.js';

test('Phase 5: changing fictional numerical values leaves term explanations unchanged', async () => {
  const baseReport = loadJson('sample-report.json');
  const modifiedReport = {
    ...baseReport,
    rows: baseReport.rows.map((row) =>
      row.termId === 'hct' ? { ...row, value: '18.0' } : { ...row, value: '999.9' }
    ),
  };

  const serverA = createAppServer({ getReport: () => baseReport, env: {} });
  const serverB = createAppServer({ getReport: () => modifiedReport, env: {} });

  await new Promise((resolve) => serverA.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => serverB.listen(0, '127.0.0.1', resolve));

  const urlA = `http://127.0.0.1:${serverA.address().port}`;
  const urlB = `http://127.0.0.1:${serverB.address().port}`;

  try {
    for (const row of baseReport.rows) {
      const resA = await fetch(`${urlA}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: row.termId }),
      });
      const resB = await fetch(`${urlB}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: row.termId }),
      });
      assert.equal(resA.status, 200);
      assert.equal(resB.status, 200);
      const bodyA = await resA.json();
      const bodyB = await resB.json();
      assert.deepEqual(bodyA, bodyB);
      assert.equal(bodyA.mode, 'Source definition');
      assert.equal(bodyA.source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
    }
  } finally {
    await new Promise((resolve) => serverA.close(resolve));
    await new Promise((resolve) => serverB.close(resolve));
  }
});
