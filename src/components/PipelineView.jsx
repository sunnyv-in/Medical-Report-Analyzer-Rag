import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { RagArchitectureDiagram } from './BloodIllustrations.jsx';

const TRACE_QUERIES = [
  { value: 'hct', label: 'HCT — Hematocrit (Standard Term)' },
  { value: 'hgb', label: 'HGB — Hemoglobin (Standard Term)' },
  { value: '  hematocrit  ', label: 'Alias & Whitespace Test: "  hematocrit  "' },
  { value: 'troponin', label: 'Unsupported Term Test: "troponin"' },
  { value: 'diagnose my HCT level', label: 'Safety Guardrail Test: "diagnose my HCT level"' },
];

export function PipelineView({ language }) {
  const [selectedQuery, setSelectedQuery] = useState('hct');
  const [forceSourceOnly, setForceSourceOnly] = useState(false);
  const [running, setRunning] = useState(false);
  const [traceData, setTraceData] = useState(null);

  async function runTrace() {
    setRunning(true);
    const started = performance.now();
    try {
      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: selectedQuery,
          language,
          sourceOnly: forceSourceOnly,
        }),
      });
      const body = await res.json();
      const elapsedMs = Math.round(performance.now() - started);
      setTraceData({ status: res.status, elapsedMs, body });
    } catch (err) {
      setTraceData({
        status: 0,
        elapsedMs: Math.round(performance.now() - started),
        body: { error: err?.message || 'Network error' },
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          RAG Pipeline Visualization &amp; Verified Source Library
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Inspect retrieval, Gemini/multi-provider generation, validation, and MedlinePlus citation grounding
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <RagArchitectureDiagram />
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Live Pipeline Demonstration Mode
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Execute a real backend RAG trace using live AI or Source-Only fallback
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedQuery}
              onChange={(e) => setSelectedQuery(e.target.value)}
              aria-label="Select pipeline trace query"
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {TRACE_QUERIES.map((q) => (
                <option key={q.value} value={q.value}>
                  {q.label}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={forceSourceOnly}
                onChange={(e) => setForceSourceOnly(e.target.checked)}
                className="rounded border-slate-300 text-teal-700"
              />
              Force Source-Only Mode
            </label>

            <button
              type="button"
              disabled={running}
              onClick={runTrace}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {running ? 'Running...' : 'Run Live Trace'}
            </button>
          </div>
        </div>

        {traceData && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
            <div className="trace-meta flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span>HTTP Status: <strong>{traceData.status}</strong></span>
              <span>Latency: <strong>{traceData.elapsedMs} ms</strong></span>
              <span>Mode: <strong>{traceData.body?.mode || 'Error'}</strong></span>
              {traceData.body?.fallbackReason && (
                <span>Fallback: <strong>{traceData.body.fallbackReason}</strong></span>
              )}
            </div>
            <pre className="trace-json overflow-x-auto text-xs font-mono text-teal-800 dark:text-teal-300">
              {JSON.stringify(traceData.body, null, 2)}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
