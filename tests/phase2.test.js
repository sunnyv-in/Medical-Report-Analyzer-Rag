import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer, loadJson, resolveTerm } from '../server/index.js';

const EXPECTED_TERMS = [
  { id: 'rbc', abbr: 'RBC', fullName: 'Red blood cells', keyword: /oxygen/i },
  { id: 'wbc', abbr: 'WBC', fullName: 'White blood cells', keyword: /infections/i },
  { id: 'plt', abbr: 'PLT', fullName: 'Platelets', keyword: /clot/i },
  { id: 'hgb', abbr: 'HGB', fullName: 'Hemoglobin', keyword: /iron-rich protein/i },
  { id: 'hct', abbr: 'HCT', fullName: 'Hematocrit', keyword: /whole blood/i },
  { id: 'mcv', abbr: 'MCV', fullName: 'Mean corpuscular volume', keyword: /average size/i },
];

test('Phase 2: sample report includes all six CBC rows with no patient info or clinical flags', () => {
  const report = loadJson('sample-report.json');
  assert.equal(report.rows.length, 6);
  const ids = report.rows.map((r) => r.termId);
  assert.deepEqual(ids, ['rbc', 'wbc', 'plt', 'hgb', 'hct', 'mcv']);
  for (const row of report.rows) {
    assert.ok(row.value && row.unit);
    assert.equal(row.flag, undefined);
    assert.equal(row.diagnosis, undefined);
  }
});

test('Phase 2: resolves all six abbreviations, full names, lowercase, extra spaces, reordered rows, and unknown terms', async () => {
  const sourceIndex = loadJson('source-index.json');
  const terms = sourceIndex.terms;

  for (const item of EXPECTED_TERMS) {
    assert.equal(resolveTerm(item.abbr, terms)?.id, item.id);
    assert.equal(resolveTerm(item.fullName, terms)?.id, item.id);
    assert.equal(resolveTerm(`  ${item.abbr.toLowerCase()}  `, terms)?.id, item.id);
    assert.equal(resolveTerm(`  ${item.fullName.toLowerCase().replace(/ /g, '   ')}  `, terms)?.id, item.id);
  }

  assert.equal(resolveTerm('hgb', terms)?.fullName, 'Hemoglobin');
  assert.equal(resolveTerm('hct', terms)?.fullName, 'Hematocrit');
  assert.equal(resolveTerm('unknown_xyz', terms), null);

  // Reordered rows check: resolution depends strictly on term ID, never array index
  const reversedTerms = [...terms].reverse();
  assert.equal(resolveTerm('hgb', reversedTerms)?.id, 'hgb');
  assert.equal(resolveTerm('hct', reversedTerms)?.id, 'hct');

  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    for (const item of EXPECTED_TERMS) {
      const res = await fetch(`${baseUrl}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termId: item.id }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.termId, item.id);
      assert.equal(body.fullName, item.fullName);
      assert.match(body.explanation, item.keyword);
      assert.match(body.source.passage, item.keyword);
    }

    const unknownRes = await fetch(`${baseUrl}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termId: 'glucose' }),
    });
    assert.equal(unknownRes.status, 404);
    const unknownBody = await unknownRes.json();
    assert.equal(unknownBody.mode, 'No verified source available');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
