import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  FolderClock,
  GitBranch,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Upload,
  User,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { DashboardView } from './components/DashboardView.jsx';
import { RecordedReportsView } from './components/RecordedReportsView.jsx';
import { AssistantView } from './components/AssistantView.jsx';
import { PipelineView } from './components/PipelineView.jsx';
import { KnowledgeView } from './components/KnowledgeView.jsx';
import { SpeechPlayer } from './components/SpeechPlayer.jsx';
import { BloodComponentIllustration } from './components/BloodIllustrations.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { ReportUploadBox } from './components/ReportUploadBox.jsx';
import { TechStackView } from './components/TechStackView.jsx';

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'es', label: 'Español (Spanish)' },
];

const PRIMARY_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" /> },
  { id: 'explorer', label: 'Explorer', icon: <FileSearch className="w-4 h-4" aria-hidden="true" /> },
  { id: 'recorded', label: 'Reports', icon: <FolderClock className="w-4 h-4" aria-hidden="true" /> },
  { id: 'knowledge', label: 'Knowledge', icon: <GraduationCap className="w-4 h-4" aria-hidden="true" /> },
];

const MORE_NAV_ITEMS = [
  { id: 'pipeline', label: 'RAG Pipeline', icon: <GitBranch className="w-4 h-4" aria-hidden="true" /> },
  { id: 'techstack', label: 'Tech Stack', icon: <Layers className="w-4 h-4" aria-hidden="true" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" aria-hidden="true" /> },
];

const ALL_NAV_ITEMS = [...PRIMARY_NAV_ITEMS, ...MORE_NAV_ITEMS];

const SAMPLE_DOWNLOAD_TEXT = `COMPLETE BLOOD COUNT (SYNTHETIC SAMPLE REPORT)
Note: Fictional educational sample only. No real patient information.

RBC (Red blood cells): 4.7 million/uL
WBC (White blood cells): 6.4 thousand/uL
Platelets (PLT): 245 thousand/uL
Hemoglobin (HGB): 14.2 g/dL
Hematocrit (HCT): 42.5 %
Mean corpuscular volume (MCV): 89.0 fL
`;

function safeStorageGet(key, fallback) {
  try {
    const val = window.localStorage.getItem(key);
    return val ?? fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore
  }
}

function getFallbackNotice() {
  return '';
}

export default function App() {
  const [activeSection, setActiveSection] = useState('explorer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [theme, setTheme] = useState(() => safeStorageGet('med-theme', 'light'));
  const [textSize, setTextSize] = useState(() => safeStorageGet('med-text-size', 'medium'));
  const [sourceOnlyMode, setSourceOnlyMode] = useState(false);

  const [user, setUser] = useState(null);
  const [authToken, setAuthToken] = useState(() => safeStorageGet('med-auth-token', ''));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const [health, setHealth] = useState({ liveModelConfigured: false, activeProvider: 'source-only' });
  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(true);
  const [reportError, setReportError] = useState('');

  const [historyReports, setHistoryReports] = useState([]);
  const [saveNotice, setSaveNotice] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [language, setLanguage] = useState('en');
  const [selectedTermId, setSelectedTermId] = useState('');
  const [explanationData, setExplanationData] = useState(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);
  const [explainError, setExplainError] = useState('');
  const [missingEvidence, setMissingEvidence] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  const [exploredTermIds, setExploredTermIds] = useState(() => {
    try {
      return JSON.parse(safeStorageGet('med-explored', '[]'));
    } catch {
      return [];
    }
  });
  const [bookmarkedTermIds, setBookmarkedTermIds] = useState(() => {
    try {
      return JSON.parse(safeStorageGet('med-bookmarks', '[]'));
    } catch {
      return [];
    }
  });

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const [explorerViewMode, setExplorerViewMode] = useState('single'); // 'single' | 'summary'
  const [summaryGuide, setSummaryGuide] = useState(null);
  const [summaryItems, setSummaryItems] = useState([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [expandedSummarySources, setExpandedSummarySources] = useState({});
  const [showDetailedTerms, setShowDetailedTerms] = useState(false);

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef(null);
  const rowRefs = useRef([]);
  const moreMenuRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    safeStorageSet('med-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-text-size', textSize);
    safeStorageSet('med-text-size', textSize);
  }, [textSize]);

  useEffect(() => {
    safeStorageSet('med-explored', JSON.stringify(exploredTermIds));
  }, [exploredTermIds]);

  useEffect(() => {
    safeStorageSet('med-bookmarks', JSON.stringify(bookmarkedTermIds));
  }, [bookmarkedTermIds]);

  const authHeaders = useMemo(
    () => (authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    [authToken]
  );

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/history', { headers: authHeaders });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reports)) {
        setHistoryReports(data.reports);
      }
    } catch {
      // Non-fatal
    }
  }, [authHeaders]);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return;
      const data = await res.json();
      setHealth(data);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadSessionUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { headers: authHeaders });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user || null);
    } catch {
      setUser(null);
    }
  }, [authHeaders]);

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    setReportError('');
    setUploadError('');
    setSaveNotice('');
    try {
      const res = await fetch('/api/report');
      if (!res.ok) {
        throw new Error('Unable to load the sample CBC report from the server.');
      }
      const data = await res.json();
      setReport(data);
    } catch (err) {
      setReportError(err?.message || 'Unable to connect to the local API.');
    } finally {
      setLoadingReport(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
    loadHealth();
    loadSessionUser();
    loadHistory();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadReport, loadHealth, loadSessionUser, loadHistory]);

  function handleAuthenticated(nextUser, token) {
    setUser(nextUser);
    setAuthToken(token || '');
    safeStorageSet('med-auth-token', token || '');
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders });
    } catch {
      // Ignore
    }
    setUser(null);
    setAuthToken('');
    safeStorageSet('med-auth-token', '');
  }

  const markExplored = useCallback((termId) => {
    setExploredTermIds((prev) => (prev.includes(termId) ? prev : [...prev, termId]));
  }, []);

  const toggleBookmark = useCallback((termId) => {
    setBookmarkedTermIds((prev) =>
      prev.includes(termId) ? prev.filter((id) => id !== termId) : [...prev, termId]
    );
  }, []);

  const fetchExplanation = useCallback(
    async (termId, targetLanguage) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      requestSeqRef.current += 1;
      const reqId = requestSeqRef.current;

      setExplorerViewMode('single');
      setSelectedTermId(termId);
      setExplanationData(null);
      setExplainError('');
      setMissingEvidence(false);
      setShowSource(false);
      setCopied(false);
      setLoadingExplanation(true);

      try {
        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            termId,
            language: targetLanguage,
            sourceOnly: sourceOnlyMode,
          }),
          signal: controller.signal,
        });

        const data = await res.json();
        if (reqId !== requestSeqRef.current) return;

        if (res.status === 404 || data?.mode === 'No verified source available') {
          setMissingEvidence(true);
          return;
        }

        if (!res.ok) {
          throw new Error(data?.error || 'Unable to load explanation.');
        }

        setExplanationData(data);
        markExplored(data.termId || termId);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (reqId !== requestSeqRef.current) return;
        setExplainError(err?.message || 'Could not reach the explanation service.');
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoadingExplanation(false);
        }
      }
    },
    [markExplored, sourceOnlyMode]
  );

  const fetchFullSummary = useCallback(
    async (targetReport, targetLanguage) => {
      if (!targetReport?.rows?.length) return;
      setExplorerViewMode('summary');
      setLoadingSummary(true);
      setSummaryError('');
      setSummaryGuide(null);
      setExpandedSummarySources({});
      setShowDetailedTerms(false);

      try {
        const res = await fetch('/api/explain-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            termIds: targetReport.rows.map((r) => r.termId),
            rows: targetReport.rows,
            language: targetLanguage,
            sourceOnly: sourceOnlyMode,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to generate report summary.');
        }
        setSummaryGuide(data.guide || null);
        setSummaryItems(data.items || []);
      } catch (err) {
        setSummaryError(err?.message || 'Could not analyze the report.');
      } finally {
        setLoadingSummary(false);
      }
    },
    [sourceOnlyMode]
  );

  async function saveReportToHistory(targetReport, sourceTypeLabel) {
    if (!targetReport?.rows?.length) return;
    try {
      const res = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          reportTitle: targetReport.reportTitle,
          reportBadge: targetReport.reportBadge,
          sourceType:
            sourceTypeLabel || (targetReport.isUploaded ? 'Uploaded Sample' : 'Built-in Sample'),
          language,
          rows: targetReport.rows,
        }),
      });
      if (res.ok) {
        await loadHistory();
        setSaveNotice('Saved to Recorded Reports.');
      }
    } catch {
      // Ignore
    }
  }

  async function handleDeleteHistory(id) {
    try {
      const res = await fetch(`/api/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (res.ok) {
        await loadHistory();
      }
    } catch {
      // Ignore
    }
  }

  function handleOpenFromHistory(saved) {
    setReport({
      reportTitle: saved.reportTitle,
      reportBadge: saved.reportBadge,
      disclaimer:
        'Tracked synthetic/sample report for educational term explanation only. Contains no diagnosis or treatment advice.',
      isUploaded: saved.sourceType !== 'Built-in Sample',
      rows: saved.rows || [],
    });
    setLanguage(saved.language || 'en');
    setSelectedTermId('');
    setExplanationData(null);
    setActiveSection('explorer');
    fetchFullSummary({ rows: saved.rows || [] }, saved.language || 'en');
  }

  const handleSelectRow = useCallback(
    (termId) => {
      fetchExplanation(termId, language);
    },
    [fetchExplanation, language]
  );

  function handleLanguageChange(e) {
    const nextLang = e.target.value;
    setLanguage(nextLang);
    if (explorerViewMode === 'summary' && report) {
      fetchFullSummary(report, nextLang);
    } else if (selectedTermId) {
      fetchExplanation(selectedTermId, nextLang);
    }
  }

  async function submitUploadedReport(payload, sourceTypeLabel) {
    setUploadError('');
    setSaveNotice('');
    setUploading(true);
    try {
      const res = await fetch('/api/parse-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not parse the uploaded report.');
      }
      setReport(data);
      setSearchQuery('');
      setSelectedTermId('');
      setExplanationData(null);
      setExplainError('');
      setMissingEvidence(false);
      setShowPasteBox(false);
      setPasteText('');
      setActiveSection('explorer');
      await saveReportToHistory(data, sourceTypeLabel);
      await fetchFullSummary(data, language);
      return true;
    } catch (err) {
      setUploadError(err?.message || 'Upload failed.');
      return false;
    } finally {
      setUploading(false);
    }
  }

  function triggerDownload(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportSummaryTxt() {
    if (!summaryItems.length && !summaryGuide) return;
    const lines = [
      `${report?.reportTitle || 'Medical Report'} — Easy Family Summary`,
      `Language: ${language.toUpperCase()}`,
      '',
      ...(summaryGuide
        ? [
            'WHAT THIS REPORT SAYS:',
            summaryGuide.whatItSays,
            '',
            'KEY HIGHLIGHTS:',
            ...(summaryGuide.simpleTakeaways || []).map((t) => `- ${t}`),
            '',
            'WHO TO CONSULT:',
            summaryGuide.whomToConsult,
            '',
            'WHAT TO AVOID:',
            ...(summaryGuide.whatToAvoid || []).map((a) => `- ${a}`),
            '',
            'QUESTIONS FOR YOUR DOCTOR:',
            ...(summaryGuide.questionsForDoctor || []).map((q) => `- ${q}`),
            '',
          ]
        : []),
      'TERM DEFINITIONS & SOURCES:',
      ...summaryItems.map(
        (item) =>
          `${item.abbreviation} (${item.fullName}) [${item.mode}]\n${item.explanation}\nSource: ${item.source?.url || 'No verified source available'}\n`
      ),
    ];
    triggerDownload('report-summary.txt', lines.join('\n'));
  }

  async function handleCopyExplanation() {
    if (!explanationData?.explanation) return;
    const content = `${explanationData.fullName} (${explanationData.abbreviation}): ${explanationData.explanation}\nSource: ${explanationData.source?.url || ''}`;
    try {
      await navigator.clipboard?.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleResetSample() {
    setSearchQuery('');
    setSelectedTermId('');
    setExplanationData(null);
    setSummaryItems([]);
    setExplorerViewMode('single');
    setShowPasteBox(false);
    setSaveNotice('');
    loadReport();
  }

  const filteredRows = useMemo(() => {
    const rows = report?.rows || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.symbol.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.termId.toLowerCase().includes(q)
    );
  }, [report, searchQuery]);

  function handleRowKeyDown(e, index, termId) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectRow(termId);
      return;
    }
    if (e.key === 'ArrowDown' && filteredRows.length > 0) {
      e.preventDefault();
      const nextIdx = (index + 1) % filteredRows.length;
      rowRefs.current[nextIdx]?.focus();
      return;
    }
    if (e.key === 'ArrowUp' && filteredRows.length > 0) {
      e.preventDefault();
      const prevIdx = (index - 1 + filteredRows.length) % filteredRows.length;
      rowRefs.current[prevIdx]?.focus();
    }
  }

  const navigateTo = (section) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setMoreMenuOpen(false);
  };

  useEffect(() => {
    if (!moreMenuOpen) return undefined;
    const handleOutside = (event) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setMoreMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [moreMenuOpen]);

  const activeMoreItem = MORE_NAV_ITEMS.find((item) => item.id === activeSection);

  const fallbackNotice = getFallbackNotice(explanationData);
  const currentLanguageLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === language)?.label || 'English';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Airy Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
            {/* Zone 1: Brand Mark */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
              >
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <Activity className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-base font-display font-bold tracking-tight text-slate-900 dark:text-white">
                  MedExplain AI
                </span>
              </button>
            </div>

            {/* Zone 2: Minimal Navigation + More Dropdown */}
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-1.5"
            >
              {PRIMARY_NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                      isActive
                        ? 'bg-teal-700 text-white font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'recorded' && (
                      <span
                        className={`px-1.5 py-0.5 text-[11px] rounded-full font-semibold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {historyReports.length}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-expanded={moreMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                    activeMoreItem || moreMenuOpen
                      ? 'bg-teal-700 text-white font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span>{activeMoreItem ? activeMoreItem.label : 'More'}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {moreMenuOpen && (
                  <div
                    role="menu"
                    aria-label="More Navigation"
                    className="absolute left-0 mt-2 w-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-40"
                  >
                    {MORE_NAV_ITEMS.map((item) => {
                      const isActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => navigateTo(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </nav>

            {/* Zone 3: Language, Theme, Account */}
            <div className="flex items-center gap-2 shrink-0">
              <select
                id="language-select"
                value={language}
                onChange={handleLanguageChange}
                aria-label="Explanation language"
                className="px-2.5 py-1.5 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label="Toggle dark or light theme"
                className="p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {user ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('dashboard')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{user.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className="p-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[34px] text-xs font-semibold rounded-full bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 text-white shadow-xs transition-all whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile Navigation"
              className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5"
            >
              {ALL_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-xs font-medium rounded-lg text-left transition-colors ${
                    activeSection === item.id
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </nav>
          )}
        </header>

        {/* Main Workspace (Full-Width Stage, Unified Top Navigation) */}
        <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 py-6">
          <main className="w-full min-w-0">
              <motion.div
                key={activeSection}
                className="min-w-0"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeSection === 'dashboard' && (
                  <DashboardView
                    user={user}
                    activeReport={report}
                    historyReports={historyReports}
                    exploredCount={exploredTermIds.length}
                    bookmarkedCount={bookmarkedTermIds.length}
                    languageLabel={currentLanguageLabel}
                    onNavigate={navigateTo}
                    onOpenAssistant={() => setAssistantOpen(true)}
                    onInspectTerm={(termId) => {
                      setActiveSection('explorer');
                      fetchExplanation(termId, language);
                    }}
                    onInspectHct={() => {
                      setActiveSection('explorer');
                      fetchExplanation('hct', language);
                    }}
                    onOpenPasteUpload={() => {
                      setActiveSection('explorer');
                      setShowPasteBox(true);
                    }}
                  />
                )}

                {activeSection === 'recorded' && (
                  <RecordedReportsView
                    user={user}
                    historyReports={historyReports}
                    onOpenReport={handleOpenFromHistory}
                    onDeleteReport={handleDeleteHistory}
                    onNewUpload={() => {
                      setActiveSection('explorer');
                      setShowPasteBox(true);
                    }}
                    onDownloadSample={() =>
                      triggerDownload('sample-cbc-report.txt', SAMPLE_DOWNLOAD_TEXT)
                    }
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}

                {activeSection === 'pipeline' && <PipelineView language={language} />}

                {activeSection === 'techstack' && <TechStackView />}

                {activeSection === 'knowledge' && (
                  <KnowledgeView
                    bookmarkedIds={bookmarkedTermIds}
                    onToggleBookmark={toggleBookmark}
                    onOpenInExplorer={(termId) => {
                      setActiveSection('explorer');
                      fetchExplanation(termId, language);
                    }}
                  />
                )}

                {activeSection === 'settings' && (
                  <div className="space-y-6">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                        Accessibility &amp; Account Settings
                      </h1>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Customize reading scale, color theme, grounding mode, and session controls
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-white">Theme Mode</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Switch between clean Light and Slate Dark</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                        >
                          Current: {theme === 'dark' ? 'Dark' : 'Light'}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-white">Text Size</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Scale reading font size across the app</div>
                        </div>
                        <div className="flex gap-2">
                          {['small', 'medium', 'large'].map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setTextSize(sz)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-lg border capitalize ${
                                textSize === sz
                                  ? 'bg-teal-700 border-teal-700 text-white'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-white">Force Source-Only Mode</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Bypass live LLM generation and always display reviewed MedlinePlus definitions</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={sourceOnlyMode}
                          onChange={(e) => setSourceOnlyMode(e.target.checked)}
                          aria-label="Force Source-Only Mode"
                          className="w-4 h-4 text-teal-700 rounded"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'explorer' && (
                  <div className="space-y-5">
                    {loadingReport && !report && (
                      <div
                        role="status"
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300"
                      >
                        Loading sample CBC report...
                      </div>
                    )}

                    {reportError && (
                      <div
                        role="alert"
                        className="alert error rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-5 text-sm text-rose-900 dark:text-rose-200 space-y-3"
                      >
                        <p>{reportError}</p>
                        <button
                          type="button"
                          onClick={loadReport}
                          className="retry-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-700 text-white"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      </div>
                    )}

                    {report && (
                      <div className="space-y-6">
                        {/* Tier 1: Report Upload & Controls */}
                        <section
                          aria-label="Upload Medical Report"
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <span className="inline-block px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 mb-1.5">
                                {report.reportBadge}
                              </span>
                              <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
                                {report.reportTitle}
                              </h1>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => fetchFullSummary(report, language)}
                                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white transition-colors"
                              >
                                Explain All Terms
                              </button>
                              <button
                                type="button"
                                onClick={() => saveReportToHistory(report)}
                                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Save Report
                              </button>
                            </div>
                          </div>

                          <ReportUploadBox
                            uploading={uploading}
                            uploadError={uploadError}
                            onSubmitFile={submitUploadedReport}
                            onResetError={() => setUploadError('')}
                          />

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setShowPasteBox((v) => !v)}
                              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {showPasteBox ? 'Close Paste Box' : 'Paste Text'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownload('sample-cbc-report.txt', SAMPLE_DOWNLOAD_TEXT)
                              }
                              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Sample .txt
                            </button>
                            {report.isUploaded && (
                              <button
                                type="button"
                                onClick={handleResetSample}
                                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Reset Sample
                              </button>
                            )}
                          </div>

                          {saveNotice && (
                            <p className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-lg px-3 py-2">
                              {saveNotice}
                            </p>
                          )}

                          {report.strippedPiiLines > 0 && (
                            <p className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-lg px-3 py-2">
                              Privacy shield: {report.strippedPiiLines} personal identifier line(s) stripped before analysis.
                            </p>
                          )}

                          {showPasteBox && (
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
                              <label
                                htmlFor="paste-report-input"
                                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                              >
                                Paste synthetic lab report text (never paste real patient records):
                              </label>
                              <textarea
                                id="paste-report-input"
                                rows={4}
                                value={pasteText}
                                onChange={(e) => setPasteText(e.target.value)}
                                placeholder="HGB: 14.2 g/dL&#10;HCT: 42.5 %&#10;MCV: 89.0 fL"
                                className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={uploading || !pasteText.trim()}
                                  onClick={() =>
                                    submitUploadedReport(
                                      { content: pasteText, filename: 'pasted-report.txt' },
                                      'Pasted Text'
                                    )
                                  }
                                  className="px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-50"
                                >
                                  Analyze Pasted Report
                                </button>
                              </div>
                            </div>
                          )}
                        </section>

                        {/* Tier 2: Full AI Report Explanation (Directly Below Image/Document Upload) */}
                        {(loadingSummary || summaryError || summaryGuide) && (
                          <section
                            aria-label="Full AI Report Explanation"
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <span className="term-chip inline-block px-2 py-0.5 text-xs font-mono font-semibold rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300">
                                  Easy Full-Report Summary
                                </span>
                                <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                                  Plain-Language Breakdown
                                </h2>
                              </div>
                              {(summaryItems.length > 0 || summaryGuide) && (
                                <button
                                  type="button"
                                  onClick={handleExportSummaryTxt}
                                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  Export .txt
                                </button>
                              )}
                            </div>

                            {loadingSummary && (
                              <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
                                Generating easy explanations for report terms...
                              </p>
                            )}

                            {summaryError && (
                              <div role="alert" className="alert error text-xs text-rose-700 dark:text-rose-300 space-y-2">
                                <p>{summaryError}</p>
                                <button
                                  type="button"
                                  onClick={() => fetchFullSummary(report, language)}
                                  className="retry-btn px-3 py-1.5 rounded bg-rose-700 text-white font-medium"
                                >
                                  Retry
                                </button>
                              </div>
                            )}

                            {!loadingSummary && !summaryError && summaryGuide && (
                              <div className="space-y-4">
                                <div className="rounded-xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/50 dark:bg-teal-950/30 p-4 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                      What Does This Report Say?
                                    </h3>
                                    <div className="flex items-center gap-2">
                                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300">
                                        {summaryGuide.mode}
                                      </span>
                                      <SpeechPlayer
                                        text={`${summaryGuide.whatItSays} ${summaryGuide.whomToConsult}`}
                                        language={language}
                                      />
                                    </div>
                                  </div>
                                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                                    {summaryGuide.whatItSays}
                                  </p>
                                  {summaryGuide.simpleTakeaways?.length > 0 && (
                                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                                      {summaryGuide.simpleTakeaways.map((point, idx) => (
                                        <li key={idx} className="leading-relaxed">
                                          {point}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                                      Who To Consult
                                    </h3>
                                    <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                                      {summaryGuide.whomToConsult}
                                    </p>
                                  </div>

                                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                                      What To Avoid
                                    </h3>
                                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                                      {(summaryGuide.whatToAvoid || []).map((item, idx) => (
                                        <li key={idx} className="leading-relaxed">
                                          {item}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>

                                  {summaryGuide.questionsForDoctor?.length > 0 && (
                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        Questions for Your Doctor
                                      </h3>
                                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                                        {summaryGuide.questionsForDoctor.map((q, idx) => (
                                          <li key={idx}>{q}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </section>
                        )}

                        {/* Tier 3: Report Terms Table & Separate Term Analysis Side-by-Side */}
                        <div className="workspace-grid grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                          <section
                            aria-label="Sample CBC Report"
                            className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                                  Report Terms ({filteredRows.length})
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Select any row to view its separate explanation and verified source
                                </p>
                              </div>
                              <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter terms..."
                                aria-label="Filter report terms"
                                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                              />
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    <th className="py-2.5 px-3">Term</th>
                                    <th className="py-2.5 px-3">Value</th>
                                    <th className="py-2.5 px-3">Unit</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                                  {filteredRows.map((row, index) => {
                                    const isSelected = selectedTermId === row.termId;
                                    return (
                                      <tr
                                        key={row.termId}
                                        ref={(el) => {
                                          rowRefs.current[index] = el;
                                        }}
                                        className={`cursor-pointer border-l-4 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                                          isSelected
                                            ? 'selected bg-teal-50/90 dark:bg-teal-950/50 border-l-teal-700 dark:border-l-teal-400'
                                            : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                        }`}
                                        onClick={() => handleSelectRow(row.termId)}
                                        onKeyDown={(e) => handleRowKeyDown(e, index, row.termId)}
                                        tabIndex={0}
                                        role="button"
                                        aria-pressed={isSelected}
                                        data-term-id={row.termId}
                                      >
                                        <td className="py-3 px-3">
                                          <span className="font-semibold text-slate-900 dark:text-white mr-2">
                                            {row.symbol}
                                          </span>
                                          <span className="text-slate-600 dark:text-slate-400 text-xs">
                                            {row.name}
                                          </span>
                                          {row.verified === false && (
                                            <span className="ml-2 px-2 py-0.5 text-[10px] font-medium rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                              No source
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-3 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                                          {row.value}
                                        </td>
                                        <td className="py-3 px-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                                          {row.unit}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </section>

                          {/* Separate Individual Term Analysis Panel */}
                          <aside
                            aria-live="polite"
                            aria-label="Term Explanation"
                            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                          >
                            {!selectedTermId && (
                              <div className="space-y-3 py-4">
                                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                                  Separate Term Analysis
                                </h2>
                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                  Click any row in the report table (such as <strong>HCT</strong>) or press Enter on a focused row to read its plain-language definition in {currentLanguageLabel} and inspect its MedlinePlus source.
                                </p>
                              </div>
                            )}

                            {selectedTermId && loadingExplanation && (
                              <div role="status" className="text-sm text-slate-500 dark:text-slate-400 py-4">
                                Loading explanation for {selectedTermId.toUpperCase()}...
                              </div>
                            )}

                            {selectedTermId && !loadingExplanation && explainError && (
                              <div
                                role="alert"
                                className="alert error rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-800 dark:text-rose-200 space-y-2.5"
                              >
                                <p>{explainError}</p>
                                <button
                                  type="button"
                                  onClick={() => handleSelectRow(selectedTermId)}
                                  className="retry-btn px-3 py-1.5 rounded bg-rose-700 text-white font-medium"
                                >
                                  Retry
                                </button>
                              </div>
                            )}

                            {selectedTermId && !loadingExplanation && missingEvidence && (
                              <div className="space-y-3">
                                <div className="detail-top flex items-start justify-between gap-2">
                                  <div>
                                    <span className="term-chip inline-block px-2 py-0.5 text-xs font-mono font-semibold rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
                                      {selectedTermId.toUpperCase()}
                                    </span>
                                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                                      No verified source available
                                    </h2>
                                  </div>
                                  <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                    No verified source available
                                  </span>
                                </div>
                                <p className="definition-text text-sm text-slate-600 dark:text-slate-300">
                                  No verified reference passage was found for this term, so no explanation was generated.
                                </p>
                              </div>
                            )}

                            {selectedTermId && !loadingExplanation && explanationData && (
                              <div className="space-y-4">
                                <div className="detail-top flex items-start justify-between gap-2">
                                  <div>
                                    <span className="term-chip inline-block px-2 py-0.5 text-xs font-mono font-semibold rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                      {explanationData.abbreviation}
                                    </span>
                                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                                      {explanationData.fullName}
                                    </h2>
                                  </div>
                                  <span
                                    className={`px-2.5 py-0.5 text-xs font-medium rounded-full border ${
                                      explanationData.mode === 'AI explanation'
                                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                                    }`}
                                  >
                                    {explanationData.mode}
                                  </span>
                                </div>

                                <BloodComponentIllustration
                                  termId={explanationData.termId}
                                  className="w-full h-32"
                                />

                                <p className="definition-text text-base leading-relaxed text-slate-800 dark:text-slate-100">
                                  {explanationData.explanation}
                                </p>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    aria-expanded={showSource}
                                    onClick={() => setShowSource((prev) => !prev)}
                                    className="source-toggle px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90"
                                  >
                                    {showSource ? 'Hide source' : 'Show source'}
                                  </button>
                                  <SpeechPlayer
                                    text={explanationData.explanation}
                                    language={language}
                                  />
                                  <button
                                    type="button"
                                    onClick={handleCopyExplanation}
                                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copied ? 'Copied!' : 'Copy'}
                                  </button>
                                  <button
                                    type="button"
                                    aria-pressed={bookmarkedTermIds.includes(explanationData.termId)}
                                    onClick={() => toggleBookmark(explanationData.termId)}
                                    className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border ${
                                      bookmarkedTermIds.includes(explanationData.termId)
                                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <Bookmark className="w-3.5 h-3.5" />
                                    {bookmarkedTermIds.includes(explanationData.termId)
                                      ? '★ Saved'
                                      : '☆ Save'}
                                  </button>
                                </div>

                                {showSource && explanationData.source && (
                                  <div className="source-panel rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                      Verified Supporting Passage
                                    </div>
                                    <blockquote className="text-sm italic text-slate-800 dark:text-slate-200 border-l-2 border-teal-600 pl-3">
                                      “{explanationData.source.passage}”
                                    </blockquote>
                                    <dl className="space-y-1.5 text-xs">
                                      <div>
                                        <dt className="font-semibold text-slate-500 dark:text-slate-400">Publisher</dt>
                                        <dd className="text-slate-800 dark:text-slate-200">{explanationData.source.publisher}</dd>
                                      </div>
                                      <div>
                                        <dt className="font-semibold text-slate-500 dark:text-slate-400">Page Title</dt>
                                        <dd className="text-slate-800 dark:text-slate-200">{explanationData.source.pageTitle}</dd>
                                      </div>
                                      <div>
                                        <dt className="font-semibold text-slate-500 dark:text-slate-400">Reference URL</dt>
                                        <dd>
                                          <a
                                            href={explanationData.source.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline break-all"
                                          >
                                            {explanationData.source.url}
                                            <ExternalLink className="w-3 h-3 shrink-0" />
                                          </a>
                                        </dd>
                                      </div>
                                    </dl>
                                  </div>
                                )}
                              </div>
                            )}
                          </aside>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
          </main>
        </div>

        {/* Quiet Educational Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-6 pr-20 sm:pr-24 mt-auto">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>MedExplain AI · Problem 01 · IIMTU Biothon 2026 · Sunny, Abhijeet, Ankush, Nikhil</p>
            <p>Grounded in verified MedlinePlus (National Library of Medicine) sources.</p>
          </div>
        </footer>

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />

        {/* Persistent Floating AI Research Assistant Widget (Lower-Right on Every Page) */}
        <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
          {assistantOpen && (
            <div
              role="region"
              aria-label="Floating AI Research Assistant"
              className="w-[360px] max-w-[calc(100vw-2.5rem)] h-[460px] max-h-[calc(100vh-7rem)] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden bg-white dark:bg-slate-900"
            >
              <AssistantView
                language={language}
                sourceOnlyMode={sourceOnlyMode}
                floating
                onClose={() => setAssistantOpen(false)}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setAssistantOpen((prev) => !prev)}
            aria-label={assistantOpen ? 'Close AI Research Assistant' : 'Open AI Research Assistant'}
            aria-expanded={assistantOpen}
            title="AI Research Assistant"
            className="group inline-flex items-center gap-2 px-4 py-3.5 rounded-full bg-gradient-to-r from-teal-700 to-sky-700 hover:from-teal-800 hover:to-sky-800 text-white shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            {assistantOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <MessageSquare className="w-5 h-5" aria-hidden="true" />
            )}
            <span className="max-w-0 overflow-hidden whitespace-nowrap group-hover:max-w-[160px] transition-all duration-200 text-xs font-semibold">
              AI Assistant
            </span>
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
