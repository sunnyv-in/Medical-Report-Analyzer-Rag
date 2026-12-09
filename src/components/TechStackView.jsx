import React from 'react';
import { Cpu, Database, Layers, ShieldCheck, Sparkles, Terminal } from 'lucide-react';

const STACK_GROUPS = [
  {
    title: 'Frontend & Accessible UI',
    icon: <Layers className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />,
    items: [
      { name: 'React 19 + Vite 6', detail: 'Fast modular single-page interface with production bundling.' },
      { name: 'Tailwind CSS v4', detail: 'Clean light and dark modes with responsive mobile-first layouts.' },
      { name: 'Lucide Icons & Motion', detail: 'Crisp medical icons and smooth section transitions.' },
      { name: 'SVG Dashboard Charts & Illustrations', detail: 'Zero-bloat interactive bar/donut charts and CBC cell diagrams.' },
      { name: 'Web Speech API', detail: 'Audio read-aloud for explanations in multiple languages.' },
    ],
  },
  {
    title: 'Backend, Auth & Document Parsing',
    icon: <Terminal className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />,
    items: [
      { name: 'Node.js HTTP API', detail: 'Lightweight REST server serving report parsing, RAG, auth, and static assets.' },
      { name: 'unpdf Text Extractor', detail: 'Extracts text directly from uploaded PDF lab reports on the server.' },
      { name: 'PII Privacy Shield', detail: 'Automatically strips personal identifiers before parsing or display.' },
      { name: 'Scrypt + HMAC Auth Store', detail: 'Secure salted password hashing and signed session tokens for user dashboards.' },
    ],
  },
  {
    title: 'RAG & Multilingual AI Layer',
    icon: <Sparkles className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />,
    items: [
      { name: 'Google Gemini Vision & Text', detail: 'Extracts terms from uploaded report images/PDFs and generates simple explanations.' },
      { name: 'Multi-Key & Provider Fallback', detail: 'Rotates across configured API keys with Groq/OpenRouter and local source fallback.' },
      { name: '6-Language Support', detail: 'English, Hindi, Punjabi, Bengali, Tamil, and Spanish plain-language output.' },
    ],
  },
  {
    title: 'Verified Knowledge Base & Testing',
    icon: <Database className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />,
    items: [
      { name: 'MedlinePlus (NIH) Index', detail: 'Verbatim CBC supporting passages and citations stored locally in JSON.' },
      { name: 'Safety Validator', detail: 'Enforces non-diagnostic explanations and attaches server-verified URLs only.' },
      { name: 'Node Test Runner + JSDOM', detail: 'Automated unit, API, PDF/image, multilingual, and React UI test suite.' },
    ],
  },
];

export function TechStackView() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Architecture &amp; Tools
          </p>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Technology Stack
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Core frameworks, document parsers, AI grounding components, and testing tools powering MedExplain AI
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
          <Cpu className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          IIMTU Biothon 2026 · Team: Sunny, Abhijeet, Ankush, Nikhil
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {STACK_GROUPS.map((group) => (
          <div
            key={group.title}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">{group.icon}</div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {group.title}
              </h2>
            </div>
            <ul className="space-y-3">
              {group.items.map((item) => (
                <li
                  key={item.name}
                  className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.name}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
        <p className="text-xs text-slate-600 dark:text-slate-300">
          API credentials remain strictly on the Node backend (loaded via server-side environment variables) and are never exposed to the browser client.
        </p>
      </div>
    </div>
  );
}
