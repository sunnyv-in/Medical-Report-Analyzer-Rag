import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractLabReportWithGemini,
  generateEasyReportGuide,
  generateGroundedExplanation,
  getConfiguredProvidersSummary,
  isDiagnosticOrAdviceQuery,
  loadEnvFile,
} from './rag.js';
import { parseUploadedReport } from './reportParser.js';
import { createHistoryStore } from './historyStore.js';
import { createAuthStore } from './authStore.js';
import { extractText } from 'unpdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

loadEnvFile(path.join(ROOT_DIR, '.env'));

const PORT = Number(process.env.PORT) || 5185;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export function loadJson(filename) {
  const filePath = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function resolveTerm(query, terms) {
  if (typeof query !== 'string') return null;
  if (isDiagnosticOrAdviceQuery(query)) return null;
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;

  return (
    terms.find((term) => {
      if (term.id.toLowerCase() === normalized) return true;
      if (term.abbreviation.toLowerCase() === normalized) return true;
      if (term.fullName.toLowerCase() === normalized) return true;
      return Array.isArray(term.aliases) && term.aliases.some((a) => a.toLowerCase() === normalized);
    }) || null
  );
}

function findTermsInSentence(question, terms) {
  const lower = String(question || '').toLowerCase();
  const matched = [];
  for (const term of terms) {
    const candidates = [term.fullName, term.abbreviation, ...(term.aliases || [])];
    const hit = candidates.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(lower);
    });
    if (hit) matched.push(term);
  }
  return matched;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function parseCookies(cookieHeader) {
  const out = {};
  if (typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function extractSessionToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.med_session || '';
}

function serveStatic(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) {
    sendJson(res, 503, {
      error: 'Frontend build not found. Run "npm run build" or "npm start".',
    });
    return;
  }

  const safePath = path.normalize(reqPath === '/' ? '/index.html' : reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(filePath).pipe(res);
}

export function createAppServer(options = {}) {
  const {
    fetchImpl = fetch,
    env = process.env,
    getSourceIndex = () => loadJson('source-index.json'),
    getReport = () => loadJson('sample-report.json'),
    historyStore = createHistoryStore(path.join(DATA_DIR, 'report-history.json')),
    authStore = createAuthStore(
      path.join(DATA_DIR, 'users.json'),
      env.SESSION_SECRET || 'medexplain-local-session-secret'
    ),
    explainDelayMs,
  } = options;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const sessionUser = authStore.authenticate(extractSessionToken(req));

    if (req.method === 'GET' && pathname === '/api/health') {
      const summary = getConfiguredProvidersSummary(env);
      sendJson(res, 200, {
        ok: true,
        providerConfigured: summary.liveModelConfigured,
        ...summary,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      sendJson(res, 200, { user: sessionUser || null });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const result = authStore.register(body);
        sendJson(res, 201, result, {
          'Set-Cookie': `med_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax`,
        });
      } catch (err) {
        sendJson(res, 400, { error: err?.message || 'Registration failed' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const result = authStore.login(body);
        sendJson(res, 200, result, {
          'Set-Cookie': `med_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax`,
        });
      } catch (err) {
        sendJson(res, 401, { error: err?.message || 'Invalid credentials' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/demo') {
      const result = authStore.loginDemo();
      sendJson(res, 200, result, {
        'Set-Cookie': `med_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax`,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'med_session=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax' }
      );
      return;
    }

    if (req.method === 'GET' && pathname === '/api/history') {
      sendJson(res, 200, { reports: historyStore.list(sessionUser?.id || null) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/history') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const saved = historyStore.save(body, sessionUser?.id || 'public');
        sendJson(res, 201, saved);
      } catch {
        sendJson(res, 400, { error: 'Invalid report history payload' });
      }
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/history/')) {
      const id = decodeURIComponent(pathname.slice('/api/history/'.length));
      const deleted = historyStore.remove(id, sessionUser?.id || null);
      if (!deleted) {
        sendJson(res, 404, { error: 'Report not found' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/report') {
      const report = getReport();
      sendJson(res, 200, report);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/parse-report') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const filename = String(body.filename || 'uploaded-sample.txt');
        const mimeType = String(body.mimeType || '').toLowerCase();
        const fileDataBase64 = typeof body.fileDataBase64 === 'string' ? body.fileDataBase64 : '';
        const sourceIndex = getSourceIndex();
        const terms = sourceIndex.terms || [];

        if (fileDataBase64) {
          const isPdf = mimeType === 'application/pdf' || /\.pdf$/i.test(filename);
          const isImage =
            mimeType.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(filename);

          if (isPdf) {
            try {
              const buf = Buffer.from(fileDataBase64, 'base64');
              const extracted = await extractText(new Uint8Array(buf), { mergePages: true });
              const pdfText = typeof extracted?.text === 'string' ? extracted.text.trim() : '';
              if (pdfText) {
                const parsedPdf = parseUploadedReport({ content: pdfText, filename, terms });
                sendJson(res, 200, parsedPdf);
                return;
              }
            } catch {
              // Fall through to Gemini multimodal if local PDF text extraction yields nothing
            }
          }

          if (isPdf || isImage) {
            const effectiveMime = isPdf
              ? 'application/pdf'
              : mimeType || (filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
            const aiExtract = await extractLabReportWithGemini({
              fileDataBase64,
              mimeType: effectiveMime,
              fetchImpl,
              env,
            });
            if (!aiExtract.ok) {
              const message =
                aiExtract.reason === 'missing_credentials'
                  ? 'Image and scanned-PDF extraction requires a configured GEMINI_API_KEY in .env. Text-based PDFs, .txt, .csv, and .json reports work without an API key.'
                  : 'Unable to extract lab terms from the uploaded PDF/image. Please verify your GEMINI_API_KEY or try a clearer image/text PDF.';
              sendJson(res, 400, { error: message });
              return;
            }
            const parsedFromAi = parseUploadedReport({
              content: JSON.stringify({ rows: aiExtract.rows }),
              filename,
              terms,
            });
            sendJson(res, 200, parsedFromAi);
            return;
          }
        }

        const parsedReport = parseUploadedReport({
          content: body.content,
          filename,
          terms,
        });
        sendJson(res, 200, parsedReport);
      } catch (err) {
        sendJson(res, 400, { error: err?.message || 'Unable to parse uploaded report.' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/assistant') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const question = String(body.question || '').trim();
        const language = typeof body.language === 'string' ? body.language : 'en';
        const sourceOnly = Boolean(body.sourceOnly);

        if (!question || isDiagnosticOrAdviceQuery(question)) {
          sendJson(res, 200, {
            mode: 'Blocked (Safety Guardrail)',
            blockedReason: 'diagnosis_or_advice_not_permitted',
            content:
              'This research-only assistant explains standard CBC lab terms using verified MedlinePlus definitions and never diagnoses conditions or gives medical advice.',
            matchedTerms: [],
          });
          return;
        }

        const sourceIndex = getSourceIndex();
        const matched = findTermsInSentence(question, sourceIndex.terms || []);
        if (matched.length === 0) {
          sendJson(res, 200, {
            mode: 'No verified source available',
            content:
              'No verified CBC term was recognized in your question. Try asking about RBC, WBC, PLT, HGB, HCT, or MCV.',
            matchedTerms: [],
          });
          return;
        }

        const explanations = [];
        for (const term of matched.slice(0, 3)) {
          const resItem = await generateGroundedExplanation(term, {
            fetchImpl,
            env,
            language,
            sourceOnly,
          });
          explanations.push(resItem.payload);
        }

        sendJson(res, 200, {
          mode: explanations[0]?.mode || 'Source definition',
          content: explanations.map((e) => e.explanation).join(' '),
          matchedTerms: explanations,
        });
      } catch {
        sendJson(res, 400, { error: 'Invalid assistant request' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/explain-all') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const termIds = Array.isArray(body.termIds) ? body.termIds.slice(0, 12) : [];
        const rows = Array.isArray(body.rows) ? body.rows.slice(0, 12) : [];
        const language = typeof body.language === 'string' ? body.language : 'en';
        const sourceOnly = Boolean(body.sourceOnly);
        const sourceIndex = getSourceIndex();
        const terms = sourceIndex.terms || [];

        const effectiveRows =
          rows.length > 0
            ? rows
            : termIds.map((id) => {
                const m = resolveTerm(String(id || ''), terms);
                return m
                  ? { termId: m.id, symbol: m.abbreviation, name: m.fullName, value: '—', unit: '—' }
                  : { termId: String(id || ''), symbol: String(id || '').toUpperCase(), name: String(id || ''), value: '—', unit: '—' };
              });

        const [items, guide] = await Promise.all([
          Promise.all(
            termIds
              .filter((rawId) => typeof rawId === 'string' && rawId && !isDiagnosticOrAdviceQuery(rawId))
              .map(async (query) => {
                const matched = resolveTerm(query, terms);
                if (!matched) {
                  return {
                    termId: query.toLowerCase(),
                    abbreviation: query.toUpperCase(),
                    fullName: query,
                    mode: 'No verified source available',
                    explanation: 'No verified medical source is indexed for this term.',
                    source: null,
                  };
                }
                const result = await generateGroundedExplanation(matched, {
                  fetchImpl,
                  env,
                  language,
                  sourceOnly,
                });
                return result.payload;
              })
          ),
          generateEasyReportGuide({
            rows: effectiveRows,
            language,
            fetchImpl,
            env,
            sourceOnly,
          }),
        ]);

        sendJson(res, 200, { language, guide, items });
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/explain') {
      try {
        const rawBody = await readRequestBody(req);
        const body = rawBody ? JSON.parse(rawBody) : {};
        const query = body.termId ?? body.term ?? '';
        const language = typeof body.language === 'string' ? body.language : 'en';
        const sourceOnly = Boolean(body.sourceOnly);

        if (typeof query !== 'string' || isDiagnosticOrAdviceQuery(query)) {
          sendJson(res, 400, {
            error: 'No verified source available',
            mode: 'No verified source available',
          });
          return;
        }

        const sourceIndex = getSourceIndex();
        const matched = resolveTerm(query, sourceIndex.terms || []);

        if (typeof explainDelayMs === 'function') {
          const delay = Number(explainDelayMs(matched?.id || query)) || 0;
          if (delay > 0) {
            await new Promise((r) => setTimeout(r, delay));
          }
        }

        if (!matched || !matched.source || !matched.source.passage) {
          sendJson(res, 404, {
            error: 'No verified source available',
            mode: 'No verified source available',
          });
          return;
        }

        const result = await generateGroundedExplanation(matched, {
          fetchImpl,
          env,
          language,
          sourceOnly,
        });
        sendJson(res, result.status, result.payload);
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload' });
      }
      return;
    }

    if (req.method === 'GET') {
      serveStatic(pathname, res);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}

function isPortInUseOnHost(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(250);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function findAvailablePort(startPort) {
  for (let candidate = startPort; candidate < startPort + 25; candidate += 1) {
    const [inUseV4, inUseV6] = await Promise.all([
      isPortInUseOnHost('127.0.0.1', candidate),
      isPortInUseOnHost('::1', candidate),
    ]);
    if (!inUseV4 && !inUseV6) {
      return candidate;
    }
  }
  throw new Error(`No available port found near ${startPort}`);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const chosenPort = await findAvailablePort(PORT);
  const server = createAppServer();
  server.listen(chosenPort, 'localhost', () => {
    if (chosenPort !== PORT) {
      console.log(`Preferred port ${PORT} is in use; using port ${chosenPort} instead.`);
    }
    console.log(`Medical Report Analyzer running at http://localhost:${chosenPort}`);
  });
}
