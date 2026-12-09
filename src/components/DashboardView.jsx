import React from 'react';
import {
  ArrowRight,
  BarChart3,
  BookmarkCheck,
  Compass,
  FileSearch,
  FolderClock,
  GitBranch,
  Globe,
  MessageSquare,
  PieChart,
  Sparkles,
  Upload,
} from 'lucide-react';

const PARAM_VISUAL_MAX = {
  rbc: 7,
  wbc: 15,
  plt: 450,
  hgb: 20,
  hct: 60,
  mcv: 120,
};

export function DashboardView({
  user,
  activeReport,
  historyReports,
  exploredCount,
  bookmarkedCount,
  languageLabel,
  onNavigate,
  onOpenAssistant,
  onInspectTerm,
  onInspectHct,
  onOpenPasteUpload,
}) {
  const quickLinks = [
    {
      section: 'explorer',
      title: 'Report Explorer & Upload',
      description: 'Upload PDFs, report images, or text and inspect verified explanations.',
      badge: 'Upload & Analyze',
      accent: 'from-teal-500/15 to-emerald-500/5 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
      icon: <FileSearch className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />,
    },
    {
      section: 'recorded',
      title: 'Recorded Reports',
      description: 'Track, reopen, and manage your saved medical reports in one place.',
      badge: `${historyReports.length} Saved`,
      accent: 'from-sky-500/15 to-cyan-500/5 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
      icon: <FolderClock className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />,
    },
    {
      section: 'assistant',
      title: 'AI Research Assistant',
      description: 'Ask plain-language questions about lab terms with instant verified citations.',
      badge: 'Ask AI',
      accent: 'from-emerald-500/15 to-teal-500/5 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
      icon: <MessageSquare className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />,
    },
    {
      section: 'pipeline',
      title: 'RAG Pipeline & Trace',
      description: 'Trace retrieval, AI generation, validation, and citation attachment.',
      badge: 'Live Inspector',
      accent: 'from-indigo-500/15 to-sky-500/5 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
      icon: <GitBranch className="w-5 h-5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />,
    },
  ];

  const reportRows = activeReport?.rows || [];
  const numericRows = reportRows.map((row) => {
    const parsed = parseFloat(String(row.value).replace(/[^\d.]/g, ''));
    const numeric = Number.isFinite(parsed) ? parsed : 0;
    const scaleMax = PARAM_VISUAL_MAX[row.termId] || Math.max(100, numeric * 1.4);
    const ratio = Math.max(0.14, Math.min(1, numeric / scaleMax));
    return { ...row, numeric, ratio };
  });

  const totalTerms = 6;
  const exploredRatio = Math.min(1, exploredCount / totalTerms);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const exploredDash = circumference * exploredRatio;

  const recentReports = historyReports.slice(0, 5);
  const maxReportTerms = Math.max(
    1,
    ...recentReports.map((r) => (r.verifiedCount || 0) + (r.unverifiedCount || 0))
  );

  return (
    <div className="space-y-6">
      {/* Polished Gradient Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-br from-teal-50/80 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/30 p-6 md:p-8 shadow-sm">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-teal-500 via-sky-500 to-emerald-400" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800/90 border border-teal-200/80 dark:border-teal-800/70 text-xs font-semibold text-teal-700 dark:text-teal-300 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5" />
              MedExplain AI · {user ? `Welcome, ${user.name}` : 'Medical Report Clarity Platform'}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-tight">
              Understand lab reports in plain language across 6 languages.
            </h1>
            <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Upload PDFs, report images, or sample CBC panels to get simple, family-friendly explanations—what the report says, who to consult, and what to avoid—backed by verified National Library of Medicine sources.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('explorer')}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 text-white text-sm font-semibold shadow-sm hover:shadow transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Sample Report
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onInspectHct}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inspect HCT (Hematocrit)
              </button>
              <button
                type="button"
                onClick={onOpenPasteUpload}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-teal-300/80 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-950/70 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Upload PDF / Image
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Languages
              </span>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">6 Ready</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                EN, HI, PA, BN, TA, ES
              </p>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Citations
              </span>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">MedlinePlus</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                NIH Verified Passages
              </p>
            </div>
            <div className="col-span-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Family-Friendly Guide
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Whole-report summaries, specialist guidance &amp; audio read-aloud
                </p>
              </div>
              <Sparkles className="w-6 h-6 text-teal-600 dark:text-teal-400 shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards with Accent Icons */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Recorded Reports</p>
            <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
              <FolderClock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 font-mono">
            {historyReports.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Saved &amp; uploaded records
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Terms Explored</p>
            <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400">
              <Compass className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 font-mono">
            {exploredCount} <span className="text-base font-normal text-slate-400">/ 6</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            CBC glossary progress
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bookmarked Terms</p>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
              <BookmarkCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2 font-mono">
            {bookmarkedCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Saved for quick review
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Language</p>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold text-teal-700 dark:text-teal-400 mt-3 truncate">
            {languageLabel}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Switch anytime in top bar
          </p>
        </div>
      </section>

      {/* Dashboard Graphs Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Dashboard Graphs">
        {/* Graph 1: Active Report Parameters Bar Chart (Per-Parameter Scaled) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                Active Report Metrics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any bar to inspect its plain-language explanation
              </p>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
              {numericRows.length} items
            </span>
          </div>

          <svg
            viewBox={`0 0 360 ${Math.max(180, numericRows.length * 36 + 12)}`}
            className="w-full h-auto"
            role="img"
            aria-label="Bar chart of active medical report values"
          >
            <defs>
              <linearGradient id="cbcBarGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0f766e" />
                <stop offset="100%" stopColor="#14b8a6" />
              </linearGradient>
            </defs>
            {numericRows.map((row, idx) => {
              const y = idx * 36 + 8;
              const barWidth = Math.round(row.ratio * 172);
              return (
                <g
                  key={row.termId}
                  transform={`translate(0, ${y})`}
                  className="cursor-pointer group"
                  onClick={() => onInspectTerm(row.termId)}
                >
                  <text
                    x="4"
                    y="16"
                    className="fill-slate-800 dark:fill-slate-200 text-[11px] font-mono font-semibold"
                  >
                    {row.symbol}
                  </text>
                  <rect
                    x="56"
                    y="3"
                    width="172"
                    height="18"
                    rx="6"
                    className="fill-slate-100 dark:fill-slate-800"
                  />
                  <rect
                    x="56"
                    y="3"
                    width={barWidth}
                    height="18"
                    rx="6"
                    fill={row.verified === false ? '#94a3b8' : 'url(#cbcBarGrad)'}
                  />
                  <text
                    x="238"
                    y="16"
                    className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono"
                  >
                    {row.value} {row.unit}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Graph 2: Term Exploration Donut Chart */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              Term Coverage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              CBC terms explored &amp; saved
            </p>
          </div>

          <div className="flex items-center justify-center py-2">
            <svg viewBox="0 0 120 120" className="w-36 h-36" role="img" aria-label="Donut chart of explored medical terms">
              <defs>
                <linearGradient id="donutGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#0d9488" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                strokeWidth="12"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                strokeWidth="12"
                stroke="url(#donutGrad)"
                strokeDasharray={`${exploredDash} ${circumference}`}
                strokeLinecap="round"
                transform="rotate(-90 60 60)"
                className="transition-all duration-300"
              />
              <text
                x="60"
                y="57"
                textAnchor="middle"
                className="fill-slate-900 dark:fill-white text-lg font-mono font-bold"
              >
                {Math.round(exploredRatio * 100)}%
              </text>
              <text
                x="60"
                y="73"
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px]"
              >
                Explored
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Explored</span>
              <p className="font-mono font-semibold text-slate-900 dark:text-white">
                {exploredCount} / {totalTerms}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Saved</span>
              <p className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                {bookmarkedCount} terms
              </p>
            </div>
          </div>
        </div>

        {/* Graph 3: Recorded Reports Verification Chart */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderClock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Recorded Reports Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified terms tracked per saved report
            </p>
          </div>

          {recentReports.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Save or upload reports to view tracking graphs.
            </p>
          ) : (
            <svg
              viewBox={`0 0 340 ${Math.max(160, recentReports.length * 42 + 12)}`}
              className="w-full h-auto"
              role="img"
              aria-label="Chart of verified terms across recorded reports"
            >
              <defs>
                <linearGradient id="repBarGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#14b8a6" />
                </linearGradient>
              </defs>
              {recentReports.map((rep, idx) => {
                const y = idx * 42 + 8;
                const verifiedW = Math.max(
                  14,
                  Math.round(((rep.verifiedCount || 0) / maxReportTerms) * 195)
                );
                const label =
                  rep.reportTitle.length > 32
                    ? `${rep.reportTitle.slice(0, 32)}…`
                    : rep.reportTitle;
                return (
                  <g key={rep.id} transform={`translate(0, ${y})`}>
                    <text
                      x="2"
                      y="12"
                      className="fill-slate-700 dark:fill-slate-300 text-[10px] font-medium"
                    >
                      {label}
                    </text>
                    <rect
                      x="2"
                      y="18"
                      width="195"
                      height="11"
                      rx="5"
                      className="fill-slate-100 dark:fill-slate-800"
                    />
                    <rect
                      x="2"
                      y="18"
                      width={verifiedW}
                      height="11"
                      rx="5"
                      fill="url(#repBarGrad)"
                    />
                    <text
                      x="208"
                      y="27"
                      className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono"
                    >
                      {rep.verifiedCount || 0} verified
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </section>

      {/* Quick Links */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quickLinks.map((card) => (
          <button
            key={card.section}
            type="button"
            onClick={() =>
              card.section === 'assistant' && onOpenAssistant
                ? onOpenAssistant()
                : onNavigate(card.section)
            }
            className="text-left rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-md hover:border-teal-500/70 dark:hover:border-teal-500 transition-all group cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-xl bg-gradient-to-br border ${card.accent}`}>
                {card.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400">
                    {card.title}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {card.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {card.description}
                </p>
              </div>
            </div>
          </button>
        ))}
      </section>
    </div>
  );
}
