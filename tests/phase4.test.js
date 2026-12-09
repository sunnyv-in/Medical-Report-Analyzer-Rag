import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { JSDOM } from 'jsdom';
import { createAppServer } from '../server/index.js';

async function loadAppComponent() {
  const srcPath = path.resolve('src/App.jsx');
  const tmpOut = path.resolve('tests/.tmp-app-bundle.mjs');
  await esbuild.build({
    entryPoints: [srcPath],
    outfile: tmpOut,
    bundle: true,
    packages: 'external',
    format: 'esm',
    jsx: 'automatic',
  });
  const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
  return { App: mod.default, cleanup: () => fs.rmSync(tmpOut, { force: true }) };
}

function setupDom() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://127.0.0.1/',
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Element = dom.window.Element;
  globalThis.SVGElement = dom.window.SVGElement;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.getComputedStyle = dom.window.getComputedStyle;
  globalThis.Node = dom.window.Node;
  globalThis.Event = dom.window.Event;
  globalThis.KeyboardEvent = dom.window.KeyboardEvent;
  globalThis.MouseEvent = dom.window.MouseEvent;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  return dom;
}

async function waitFor(predicate, timeoutMs = 2000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = predicate();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error('Timed out waiting for condition');
}

test('Phase 4: UI supports all rows, keyboard navigation, source toggle, race protection, and retry', async () => {
  const dom = setupDom();
  const React = await import('react');
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App, cleanup } = await loadAppComponent();

  let disconnected = false;
  let delayHct = false;

  const server = createAppServer({
    env: {},
    explainDelayMs: (termId) => (delayHct && termId === 'hct' ? 180 : 0),
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    if (disconnected && urlStr.includes('/api/explain')) {
      return Promise.reject(new Error('Failed to fetch: API disconnected'));
    }
    const target = urlStr.startsWith('/') ? `${baseUrl}${urlStr}` : urlStr;
    return realFetch(target, init);
  };

  const container = document.getElementById('root');
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(React.createElement(App));
    });

    await waitFor(() => document.querySelectorAll('tbody tr').length === 6);

    // 1. Click every row and verify highlight + explanation
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    const expectedOrder = ['rbc', 'wbc', 'plt', 'hgb', 'hct', 'mcv'];
    assert.deepEqual(
      rows.map((r) => r.getAttribute('data-term-id')),
      expectedOrder
    );

    for (const row of rows) {
      const termId = row.getAttribute('data-term-id');
      await act(async () => {
        row.click();
      });
      await waitFor(() => {
        const chip = document.querySelector('.term-chip');
        return chip && chip.textContent === termId.toUpperCase();
      });
      assert.equal(row.classList.contains('selected'), true);
      assert.equal(row.getAttribute('aria-pressed'), 'true');
    }

    // 2. Expand and collapse the source
    const toggleBtn = document.querySelector('.source-toggle');
    assert.equal(toggleBtn.textContent, 'Show source');
    await act(async () => {
      toggleBtn.click();
    });
    assert.ok(document.querySelector('.source-panel'));
    assert.equal(document.querySelector('.source-toggle').textContent, 'Hide source');

    await act(async () => {
      document.querySelector('.source-toggle').click();
    });
    assert.equal(document.querySelector('.source-panel'), null);

    // 3. Keyboard-only navigation: ArrowDown + Enter selects RBC
    const lastRow = rows[5];
    lastRow.focus();
    await act(async () => {
      lastRow.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    assert.equal(document.activeElement, rows[0]);
    await act(async () => {
      rows[0].dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await waitFor(() => document.querySelector('.term-chip')?.textContent === 'RBC');

    // 4. Race condition: delay HCT, then quickly select HGB; final heading & citation must be HGB
    delayHct = true;
    await act(async () => {
      rows[4].click(); // HCT (delayed 180ms)
    });
    await act(async () => {
      rows[3].click(); // HGB (immediate)
    });
    await waitFor(() => document.querySelector('.term-chip')?.textContent === 'HGB');
    // Wait past HCT's 180ms delay to verify stale response does not overwrite HGB
    await new Promise((r) => setTimeout(r, 240));
    assert.equal(document.querySelector('.term-chip')?.textContent, 'HGB');
    assert.equal(document.querySelector('.detail-top h2')?.textContent, 'Hemoglobin');
    await act(async () => {
      document.querySelector('.source-toggle').click();
    });
    assert.match(document.querySelector('.source-panel blockquote')?.textContent || '', /Hemoglobin/);
    delayHct = false;

    // 5. Disconnect local API, trigger failure, reconnect, and verify Retry works
    disconnected = true;
    await act(async () => {
      rows[2].click(); // PLT
    });
    await waitFor(() => document.querySelector('.retry-btn'));
    assert.match(document.querySelector('.alert.error')?.textContent || '', /API disconnected/i);

    disconnected = false;
    await act(async () => {
      document.querySelector('.retry-btn').click();
    });
    await waitFor(() => document.querySelector('.term-chip')?.textContent === 'PLT');
    assert.equal(document.querySelector('.detail-top h2')?.textContent, 'Platelets');

    // 6. Language switch re-fetches explanation in selected language (Hindi)
    const langSelect = document.getElementById('language-select');
    assert.ok(langSelect);
    await act(async () => {
      langSelect.value = 'hi';
      langSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    });
    await waitFor(() => /[\u0900-\u097F]/.test(document.querySelector('.definition-text')?.textContent || ''));

    // 7. Verify responsive mobile layout CSS rule exists
    const cssText = fs.readFileSync(path.resolve('src/styles.css'), 'utf8');
    assert.match(cssText, /@media\s*\(max-width:\s*820px\)/);
    assert.match(cssText, /grid-template-columns:\s*1fr/);
  } finally {
    globalThis.fetch = realFetch;
    await act(async () => {
      root.unmount();
    });
    await new Promise((resolve) => server.close(resolve));
    cleanup();
  }
});
