import React, { useState } from 'react';
import { ExternalLink, Send, ShieldAlert, Trash2, X } from 'lucide-react';

const SUGGESTED_QUESTIONS = [
  'What does HCT mean in a CBC report?',
  'Compare Hemoglobin (HGB) and Hematocrit (HCT)',
  'What do Platelets (PLT) and WBC do?',
  'Can you diagnose my HCT level?',
];

export function AssistantView({ language, sourceOnlyMode, floating = false, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          language,
          sourceOnly: sourceOnlyMode,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.content || 'Unable to process question.',
          mode: data.mode,
          matchedTerms: data.matchedTerms || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Connection error while reaching the RAG assistant endpoint.',
          mode: 'Error',
          matchedTerms: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={
        floating
          ? 'flex flex-col h-full bg-white dark:bg-slate-900'
          : 'space-y-5'
      }
    >
      <div
        className={
          floating
            ? 'px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2'
            : 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3'
        }
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            AI Research Assistant
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Ask plain-language questions about lab terms
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              aria-label="Clear chat"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {!floating && 'Clear Chat'}
            </button>
          )}
          {floating && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Research Assistant"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div
        className={
          floating
            ? 'flex-1 flex flex-col p-4 gap-3 min-h-0'
            : 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4'
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendQuestion(q)}
              className="px-2.5 py-1 text-[11px] font-medium rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-teal-600 dark:hover:border-teal-400 transition-colors text-left"
            >
              {q}
            </button>
          ))}
        </div>

        <div
          className={`space-y-3 overflow-y-auto pr-1 ${
            floating ? 'flex-1 min-h-[180px] max-h-[300px]' : 'min-h-[240px] max-h-[420px]'
          }`}
        >
          {messages.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Select a suggested prompt above or ask about RBC, WBC, PLT, HGB, HCT, or MCV.
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl p-3 ${
                m.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-teal-700 text-white'
                  : 'mr-auto max-w-[92%] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 space-y-1.5'
              }`}
            >
              {m.role === 'assistant' && m.mode && (
                <div className="flex items-center gap-2 text-[10px] font-medium">
                  {m.mode.includes('Blocked') ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                      <ShieldAlert className="w-3 h-3" />
                      {m.mode}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                      {m.mode}
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs leading-relaxed">{m.content}</p>
              {m.matchedTerms?.length > 0 && (
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                  {m.matchedTerms.map((t) =>
                    t.source?.url ? (
                      <a
                        key={t.termId}
                        href={t.source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        {t.abbreviation} Source
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null
                  )}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Retrieving verified MedlinePlus evidence...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about RBC, WBC, PLT, HGB, HCT, or MCV..."
            className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
