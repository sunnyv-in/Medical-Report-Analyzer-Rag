import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server/index.js';

function buildMinimalTextPdfBuffer(textLines) {
  const escaped = textLines
    .map((line, i) => `${i === 0 ? '' : '0 -18 Td '}(${line.replace(/[()\\]/g, '\\$&')}) Tj`)
    .join('\n');
  const streamBody = `BT\n/F1 12 Tf\n72 720 Td\n${escaped}\nET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamBody, 'utf8')} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

test('POST /api/parse-report extracts lab terms from an uploaded text PDF without needing an API key', async () => {
  const pdfBuf = buildMinimalTextPdfBuffer([
    'Patient Name: Demo Sample',
    'Hemoglobin 14.2 g/dL',
    'HCT 42.5 %',
    'MCV 89.0 fL',
  ]);

  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const res = await fetch(`${baseUrl}/api/parse-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'sample-cbc.pdf',
        mimeType: 'application/pdf',
        fileDataBase64: pdfBuf.toString('base64'),
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.isUploaded, true);
    assert.deepEqual(
      data.rows.map((r) => r.termId),
      ['hgb', 'hct', 'mcv']
    );
    assert.equal(data.strippedPiiLines, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('POST /api/parse-report extracts lab terms from an uploaded image via Gemini Vision and explains missing key gracefully', async () => {
  const fakePngBase64 = Buffer.from('fake-png-bytes').toString('base64');

  // 1. Without API key, returns clear guidance
  const noKeyServer = createAppServer({ env: {} });
  await new Promise((resolve) => noKeyServer.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${noKeyServer.address().port}/api/parse-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'cbc-photo.png',
        mimeType: 'image/png',
        fileDataBase64: fakePngBase64,
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /GEMINI_API_KEY/i);
  } finally {
    await new Promise((resolve) => noKeyServer.close(resolve));
  }

  // 2. With Gemini key, extracts inlineData image via multimodal endpoint
  let sawInlineImage = false;
  const mockFetch = async (_url, init) => {
    const parsedBody = JSON.parse(init.body);
    const parts = parsedBody.contents[0].parts;
    if (parts.some((p) => p.inlineData?.mimeType === 'image/png' && p.inlineData?.data === fakePngBase64)) {
      sawInlineImage = true;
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
                  text: '```json\n{"rows":[{"symbol":"RBC","name":"Red blood cells","value":"4.7","unit":"million/uL"},{"symbol":"HCT","name":"Hematocrit","value":"42.5","unit":"%"},{"symbol":"Glucose","name":"Glucose","value":"95","unit":"mg/dL"}]}\n```',
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const aiServer = createAppServer({
    fetchImpl: mockFetch,
    env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-vision-key' },
  });
  await new Promise((resolve) => aiServer.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${aiServer.address().port}/api/parse-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'cbc-photo.png',
        mimeType: 'image/png',
        fileDataBase64: fakePngBase64,
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(sawInlineImage, true);
    assert.deepEqual(
      data.rows.map((r) => r.termId),
      ['rbc', 'hct', 'glucose']
    );
    assert.equal(data.rows[0].verified, true);
    assert.equal(data.rows[2].verified, false);
  } finally {
    await new Promise((resolve) => aiServer.close(resolve));
  }
});
