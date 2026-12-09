import React, { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  FlaskConical,
  FolderOpen,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

function getSourceVisual(sourceType = '') {
  const lower = sourceType.toLowerCase();
  if (lower.includes('pdf')) {
    return {
      icon: FileText,
      bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60',
      pill: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
      category: 'pdf',
    };
  }
  if (lower.includes('image')) {
    return {
      icon: ImageIcon,
      bg: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/60',
      pill: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
      category: 'image',
    };
  }
  return {
    icon: FlaskConical,
    bg: 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-800/60',
    pill: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
    category: 'sample',
  };
}

function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function RecordedReportsView({
  user,
  historyReports,
  onOpenReport,
  onDeleteReport,
  onNewUpload,
  onDownloadSample,
}) {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState('all');

  const counts = useMemo(() => {
    const pdfCount = historyReports.filter((r) => (r.sourceType || '').toLowerCase().includes('pdf')).length;
    const imgCount = historyReports.filter((r) => (r.sourceType || '').toLowerCase().includes('image')).length;
    return { total: historyReports.length, pdfCount, imgCount };
  }, [historyReports]);

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return historyReports.filter((item) => {
      const visual = getSourceVisual(item.sourceType);
      if (filterType !== 'all' && visual.category !== filterType) {
        return false;
      }
      if (!q) return true;
      return (
        (item.reportTitle || '').toLowerCase().includes(q) ||
        (item.sourceType || '').toLowerCase().includes(q)
      );
    });
  }, [historyReports, query, filterType]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-500 via-sky-500 to-teal-500"
          aria-hidden="true"
        />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{user ? `${user.name}'s Report History` : 'Saved & Uploaded Lab Reports'}</span>
            </div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900 dark:text-white">
              Recorded Medical Reports
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Re-open analyzed PDFs, report photos, and sample CBC panels in any language.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onDownloadSample}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Sample .txt
            </button>
            <button
              type="button"
              onClick={onNewUpload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 text-white shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Upload New Report
            </button>
          </div>
        </div>

        {/* Filter & Search Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `All (${counts.total})` },
              { id: 'pdf', label: `PDF (${counts.pdfCount})` },
              { id: 'image', label: `Images (${counts.imgCount})` },
              { id: 'sample', label: 'Samples' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filterType === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved reports..."
              aria-label="Search saved reports"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
          </div>
        </div>
      </div>

      {/* Report Cards Grid */}
      {filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {historyReports.length === 0
              ? 'No recorded reports yet.'
              : 'No reports match your current filter.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload a medical report PDF or photo in Explorer to analyze it and save it here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReports.map((item) => {
            const visual = getSourceVisual(item.sourceType);
            const SourceIcon = visual.icon;
            const totalTerms =
              (item.verifiedCount || 0) + (item.unverifiedCount || 0) || (item.rows?.length || 0);
            const previewRows = Array.isArray(item.rows) ? item.rows.slice(0, 3) : [];

            return (
              <article
                key={item.id}
                className="group rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:shadow-md hover:border-teal-300/80 dark:hover:border-teal-700/70 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${visual.bg}`}
                      >
                        <SourceIcon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.reportTitle}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${visual.pill}`}
                          >
                            {item.sourceType}
                          </span>
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {formatShortDate(item.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-semibold uppercase text-slate-600 dark:text-slate-300 shrink-0">
                      {item.language || 'en'}
                    </span>
                  </div>

                  {/* Extracted Biomarker Preview Chips */}
                  {previewRows.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {previewRows.map((row, idx) => (
                        <span
                          key={`${item.id}-${row.termId || row.symbol}-${idx}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {row.symbol}
                          </span>
                          <span className="font-mono text-teal-700 dark:text-teal-400">
                            {row.value} {row.unit}
                          </span>
                        </span>
                      ))}
                      {item.rows && item.rows.length > 3 && (
                        <span className="inline-flex items-center px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          +{item.rows.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {totalTerms} {totalTerms === 1 ? 'term' : 'terms'}
                    </span>{' '}
                    analyzed
                    {item.verifiedCount > 0 ? ` · ${item.verifiedCount} MedlinePlus` : ''}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDeleteReport(item.id)}
                      aria-label={`Delete ${item.reportTitle}`}
                      title="Delete report"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReport(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Open Report
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
