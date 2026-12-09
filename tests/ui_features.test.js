import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { JSDOM } from 'jsdom';
import { createAppServer } from '../server/index.js';
import { createHistoryStore } from '../server/historyStore.js';
import { createAuthStore } from '../server/authStore.js';

async function loadAppComponent() {
  const srcPath = path.resolve('src/App.jsx');
  const tmpOut = path.resolve('tests/.tmp-ui-features-bundle.mjs');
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
  globalThis.File = dom.window.File;
  globalThis.FileReader = dom.window.FileReader;
  globalThis.KeyboardEvent = dom.window.KeyboardEvent;
  globalThis.MouseEvent = dom.window.MouseEvent;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  return dom;
}

async function waitFor(predicate, timeoutMs = 2500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = predicate();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error('Timed out waiting for condition');
}

function clickButtonByText(text) {
  const buttons = Array.from(document.querySelectorAll('button'));
  const target = buttons.find((b) => b.textContent.trim().includes(text));
  assert.ok(target, `Expected button containing "${text}"`);
  target.click();
  return target;
}

test('Auth & Assistant API: register, login, demo login, user-scoped recorded reports, and assistant safety guardrails', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'med-auth-'));
  const authStore = createAuthStore(path.join(tmpDir, 'users.json'));
  const historyStore = createHistoryStore(path.join(tmpDir, 'history.json'));

  const server = createAppServer({ authStore, historyStore, env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Register user A
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny', email: 'sunny@example.com', password: 'secret123' }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.email, 'sunny@example.com');
    assert.ok(regData.token);

    // 2. Login as user A
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sunny@example.com', password: 'secret123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();

    // 3. Save user-scoped report under Sunny's token
    const saveRes = await fetch(`${baseUrl}/api/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({
        reportTitle: 'Sunny CBC Upload',
        sourceType: 'Uploaded PDF',
        language: 'en',
        rows: [{ termId: 'hct', symbol: 'HCT', name: 'Hematocrit', value: '42.5', unit: '%', verified: true }],
      }),
    });
    assert.equal(saveRes.status, 201);

    // Guest cannot see Sunny's private report; Sunny sees it
    const guestHist = await (await fetch(`${baseUrl}/api/history`)).json();
    assert.equal(guestHist.reports.length, 0);

    const sunnyHist = await (
      await fetch(`${baseUrl}/api/history`, {
        headers: { Authorization: `Bearer ${loginData.token}` },
      })
    ).json();
    assert.equal(sunnyHist.reports.length, 1);
    assert.equal(sunnyHist.reports[0].reportTitle, 'Sunny CBC Upload');

    // 4. Demo login works
    const demoRes = await fetch(`${baseUrl}/api/auth/demo`, { method: 'POST' });
    assert.equal(demoRes.status, 200);
    assert.equal((await demoRes.json()).user.email, 'demo@medexplain.local');

    // 5. Assistant blocks diagnosis and explains HCT with MedlinePlus citation
    const blockedRes = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Can you diagnose my HCT level?' }),
    });
    const blocked = await blockedRes.json();
    assert.match(blocked.mode, /Blocked/i);

    const okAssistRes = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is HCT?', language: 'hi' }),
    });
    const okAssist = await okAssistRes.json();
    assert.equal(okAssist.mode, 'Source definition');
    assert.match(okAssist.content, /[\u0900-\u097F]/);
    assert.equal(okAssist.matchedTerms[0].source.url, 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('MedExplain AI UI + MediLens features: Auth modal, Dashboard, Recorded Reports, Assistant, Pipeline, Knowledge Quiz, Settings', async () => {
  const dom = setupDom();
  const React = await import('react');
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App, cleanup } = await loadAppComponent();

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'med-ui-'));
  const authStore = createAuthStore(path.join(tmpDir, 'users.json'));
  const historyStore = createHistoryStore(path.join(tmpDir, 'history.json'));
  historyStore.save({
    id: 'seeded-1',
    reportTitle: 'CBC Demo Sample',
    sourceType: 'Built-in Sample',
    language: 'en',
    rows: [
      { termId: 'hct', symbol: 'HCT', name: 'Hematocrit', value: '42.5', unit: '%', verified: true },
      { termId: 'hgb', symbol: 'HGB', name: 'Hemoglobin', value: '14.2', unit: 'g/dL', verified: true },
    ],
  });

  const server = createAppServer({ authStore, historyStore, env: {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    return realFetch(urlStr.startsWith('/') ? `${baseUrl}${urlStr}` : urlStr, init);
  };

  const container = document.getElementById('root');
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(React.createElement(App));
    });
    await waitFor(() => document.querySelectorAll('tbody tr').length === 6);

    // 1. Theme toggle in MedExplain AI header
    assert.equal(document.documentElement.getAttribute('data-theme'), 'light');
    await act(async () => {
      document.querySelector('button[aria-label="Toggle dark or light theme"]').click();
    });
    assert.equal(document.documentElement.getAttribute('data-theme'), 'dark');

    // 2. Demo sign-in via Auth Modal
    await act(async () => {
      clickButtonByText('Sign In');
    });
    await waitFor(() => document.querySelector('[role="dialog"]'));
    await act(async () => {
      clickButtonByText('1-Click Demo Researcher Sign-In');
    });
    await waitFor(() => !document.querySelector('[role="dialog"]'));
    assert.match(document.body.textContent, /Demo Researcher/);

    // 3. Filter rows, select HCT, bookmark, Listen fallback
    const searchInput = document.querySelector('input[type="search"]');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
      setter.call(searchInput, 'hematocrit');
      searchInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await waitFor(() => document.querySelectorAll('tbody tr').length === 1);

    await act(async () => {
      document.querySelector('tbody tr').click();
    });
    await waitFor(() => document.querySelector('.term-chip')?.textContent === 'HCT');

    await act(async () => {
      clickButtonByText('☆ Save');
    });
    assert.ok(document.body.textContent.includes('★ Saved'));

    await act(async () => {
      clickButtonByText('Listen');
    });
    assert.match(document.querySelector('.speech-note')?.textContent || '', /not supported/i);

    // 4. Open Dashboard (check graphs + ensure status boxes removed) & Recorded Reports
    await act(async () => {
      clickButtonByText('Dashboard');
    });
    await waitFor(() => document.body.textContent.includes('Welcome, Demo Researcher'));
    assert.ok(document.querySelector('svg[aria-label="Bar chart of active medical report values"]'));
    assert.ok(document.querySelector('svg[aria-label="Donut chart of explored medical terms"]'));
    assert.ok(document.querySelector('svg[aria-label="Chart of verified terms across recorded reports"]'));
    assert.equal(document.querySelector('aside[aria-label="Workspace Sections"]'), null);
    assert.equal(document.body.textContent.includes('Research & Educational Use Only:'), false);
    assert.equal(document.body.textContent.includes('Active User & System Scope'), false);
    assert.equal(document.body.textContent.includes('Source-Only Fallback'), false);

    await act(async () => {
      clickButtonByText('Reports');
    });
    await waitFor(() => document.body.textContent.includes('CBC Demo Sample'));

    // 5. Open floating lower-right AI Research Assistant & ask suggested diagnostic prompt
    const assistantFab = document.querySelector('button[aria-label="Open AI Research Assistant"]');
    assert.ok(assistantFab);
    await act(async () => {
      assistantFab.click();
    });
    await waitFor(() => document.body.textContent.includes('AI Research Assistant'));
    await act(async () => {
      clickButtonByText('Can you diagnose my HCT level?');
    });
    await waitFor(() => document.body.textContent.includes('Blocked (Safety Guardrail)'));
    await act(async () => {
      document.querySelector('button[aria-label="Close AI Research Assistant"]').click();
    });

    // 6. Open RAG Pipeline and Tech Stack from the More dropdown menu
    await act(async () => {
      document.querySelector('button[aria-haspopup="menu"]').click();
    });
    await act(async () => {
      clickButtonByText('RAG Pipeline');
    });
    await waitFor(() => document.querySelector('select[aria-label="Select pipeline trace query"]'));
    await act(async () => {
      clickButtonByText('Run Live Trace');
    });
    await waitFor(() => document.querySelector('.trace-json'));
    assert.match(document.querySelector('.trace-meta')?.textContent || '', /HTTP Status:\s*200/);

    await act(async () => {
      document.querySelector('button[aria-haspopup="menu"]').click();
    });
    await waitFor(() => Boolean(document.querySelector('[role="menu"]')));
    await act(async () => {
      clickButtonByText('Tech Stack');
    });
    await waitFor(() => document.body.textContent.includes('Technology Stack'));
    assert.match(document.body.textContent, /React 19 \+ Vite 6/);
    assert.match(document.body.textContent, /Google Gemini Vision & Text/);

    // 7. Open Knowledge and answer all 4 questions
    await act(async () => {
      clickButtonByText('Knowledge');
    });
    await waitFor(() => document.querySelector('.quiz-list'));
    const quizCards = Array.from(document.querySelectorAll('.quiz-card'));
    await act(async () => {
      Array.from(quizCards[0].querySelectorAll('button')).find((b) => b.textContent.includes('Hematocrit (HCT)')).click();
      Array.from(quizCards[1].querySelectorAll('button')).find((b) => b.textContent.includes('Platelets (PLT)')).click();
      Array.from(quizCards[2].querySelectorAll('button')).find((b) => b.textContent.includes('The average size of your red blood cells')).click();
      Array.from(quizCards[3].querySelectorAll('button')).find((b) => b.textContent.includes('It explains lab terms only and never diagnoses')).click();
    });
    assert.match(document.body.textContent, /CBC Knowledge Check \(4\/4\)/);

    // 8. Settings text-size toggle
    await act(async () => {
      document.querySelector('button[aria-haspopup="menu"]').click();
    });
    await waitFor(() => Boolean(document.querySelector('[role="menu"]')));
    await act(async () => {
      clickButtonByText('Settings');
    });
    await waitFor(() => document.body.textContent.includes('Accessibility & Account Settings'));
    await act(async () => {
      clickButtonByText('large');
    });
    assert.equal(document.documentElement.getAttribute('data-text-size'), 'large');
    // 9. Upload dropzone stages preview & Submit for AI Analysis button, then analyzes
    await act(async () => {
      clickButtonByText('Explorer');
    });
    await waitFor(() => document.querySelector('input[aria-label="Upload medical report document or image"]'));
    const fileInput = document.querySelector('input[aria-label="Upload medical report document or image"]');
    const sampleFile = new dom.window.File(['HCT 43.1 %\nHGB 14.5 g/dL'], 'lab-upload.txt', {
      type: 'text/plain',
    });
    Object.defineProperty(fileInput, 'files', { value: [sampleFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    });
    await waitFor(() => document.body.textContent.includes('Submit for AI Analysis'));
    assert.match(document.body.textContent, /lab-upload\.txt/);
    await act(async () => {
      clickButtonByText('Submit for AI Analysis');
    });
    await waitFor(() => document.body.textContent.includes('Uploaded Sample Report (lab-upload.txt)'));
    await waitFor(() => document.body.textContent.includes('What Does This Report Say?'));
    assert.match(document.body.textContent, /Plain-Language Breakdown/);
    assert.match(document.body.textContent, /What Does This Report Say\?/);
    assert.match(document.body.textContent, /Who To Consult/);
    assert.match(document.body.textContent, /What To Avoid/);
  } finally {
    globalThis.fetch = realFetch;
    await act(async () => {
      root.unmount();
    });
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
    cleanup();
  }
});
