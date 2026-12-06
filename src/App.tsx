import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Undo2 } from 'lucide-react';
import rulesetJson from '../rules/patterns.json';
import { analyzeText, getScoreLabel } from '../lib/detector.mjs';
import type { AnalysisResult, DocMode, LintIssue, Ruleset } from './types';
import { getModeMeta } from './data/presets';
import { Header } from './components/Header';
import { HighlightPreview } from './components/HighlightPreview';
import { AuditPanel } from './components/AuditPanel';

const ruleset = rulesetJson as Ruleset;
const DRAFT_TEXT_KEY = 'deslop-draft-text';
const DRAFT_MODE_KEY = 'deslop-draft-mode';
const VALID_DOC_MODES: DocMode[] = ['akademik', 'artikel', 'santai'];

function loadSavedMode(): DocMode {
  if (typeof window === 'undefined') return 'akademik';
  try {
    const saved = localStorage.getItem(DRAFT_MODE_KEY) as DocMode | null;
    if (saved && VALID_DOC_MODES.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'akademik';
}

function loadSavedText(fallbackMode: DocMode): string {
  if (typeof window === 'undefined') return getModeMeta(fallbackMode).beforeSample;
  try {
    const saved = localStorage.getItem(DRAFT_TEXT_KEY);
    if (saved !== null) return saved;
  } catch {
    // Ignore storage errors
  }
  return getModeMeta(fallbackMode).beforeSample;
}

const SEVERITY_WEIGHT: Record<LintIssue['severity'], number> = {
  high: 10,
  medium: 6,
  low: 3,
};

function makeIgnoreKey(issue: LintIssue): string {
  return `${issue.id}::${issue.matchedText.toLowerCase()}`;
}

/**
 * Hapus rentang frasa dari teks sambil merapikan spasi, tanda koma menggantung, dan huruf kapital awal kalimat.
 */
function removePhraseCleanly(source: string, start: number, end: number): string {
  let before = source.slice(0, start);
  let after = source.slice(end);

  const atSentenceStart = before.trim() === '' || /[.!?\n]\s*$/.test(before);

  // Jika frasa pembuka diikuti koma + spasi (mis. "Di era digital saat ini, kecerdasan...")
  if (atSentenceStart && /^\s*,\s+/.test(after)) {
    after = after.replace(/^\s*,\s+/, '');
    if (after.length > 0) {
      after = after[0].toUpperCase() + after.slice(1);
    }
  } else if (/\s$/.test(before) && /^\s/.test(after)) {
    after = after.replace(/^\s+/, '');
  } else if (/\s$/.test(before) && /^[,.;:!?]/.test(after)) {
    before = before.replace(/\s+$/, '');
  }

  return (before + after).replace(/[ \t]{2,}/g, ' ');
}

export function App() {
  const [mode, setMode] = useState<DocMode>(() => loadSavedMode());
  const [text, setText] = useState<string>(() => loadSavedText(loadSavedMode()));
  const [viewTab, setViewTab] = useState<'highlight' | 'edit'>('highlight');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeIssueIndex, setActiveIssueIndex] = useState<number | null>(null);
  const [ignoredKeys, setIgnoredKeys] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [copiedText, setCopiedText] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('deslop-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Auto-save draft teks & mode ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_MODE_KEY, mode);
      localStorage.setItem(DRAFT_TEXT_KEY, text);
    } catch {
      // Ignore storage quota errors
    }
  }, [mode, text]);

  const rawResult = useMemo(() => analyzeText(text, ruleset, { mode }), [text, mode]);

  // Terapkan daftar frasa yang diabaikan pengguna
  const result: AnalysisResult = useMemo(() => {
    if (ignoredKeys.length === 0) return rawResult;

    const ignoredSet = new Set(ignoredKeys);
    const remainingIssues = rawResult.issues.filter((item) => !ignoredSet.has(makeIgnoreKey(item)));

    const summaryByCategory: Record<string, number> = {};
    for (const item of remainingIssues) {
      summaryByCategory[item.category] = (summaryByCategory[item.category] || 0) + 1;
    }

    const rawPoints = remainingIssues.reduce(
      (sum, item) => sum + (SEVERITY_WEIGHT[item.severity] || 5),
      0
    );
    const lengthFactor = Math.max(1, rawResult.stats.wordCount / 140);
    const score = Math.min(100, Math.round(rawPoints / Math.sqrt(lengthFactor)));

    return {
      ...rawResult,
      score,
      status: getScoreLabel(score),
      summaryByCategory,
      issues: remainingIssues,
    };
  }, [rawResult, ignoredKeys]);

  const currentModeMeta = getModeMeta(mode);

  const pushHistory = useCallback((snapshot: string) => {
    setHistory((prev) => [...prev.slice(-29), snapshot]);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setText(last);
      setActiveIssueIndex(null);
      return prev.slice(0, -1);
    });
  }, []);

  // Shortcut Ctrl+Z / Cmd+Z saat berada di tab Pratinjau
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.isContentEditable;
      if (isEditable) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (history.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [history.length, handleUndo]);

  const handleCopyText = async () => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadMarkdown = () => {
    if (!text.trim()) return;
    const baseName = uploadedFileName
      ? `${uploadedFileName.replace(/\.(md|txt)$/i, '')}-clean.md`
      : `deslop-id-${mode}.md`;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = baseName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleModeChange = (nextMode: DocMode) => {
    const prevMeta = getModeMeta(mode);
    const nextMeta = getModeMeta(nextMode);
    const wasUsingPreset =
      text.trim() === prevMeta.beforeSample.trim() || text.trim() === prevMeta.afterSample.trim();

    setMode(nextMode);
    setSelectedCategory(null);
    setActiveIssueIndex(null);
    setIgnoredKeys([]);

    if (wasUsingPreset) {
      setText(nextMeta.beforeSample);
      setHistory([]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (text.trim()) pushHistory(text);
        setText(reader.result);
        setUploadedFileName(file.name);
        setSelectedCategory(null);
        setActiveIssueIndex(null);
        setIgnoredKeys([]);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSelectIssueFromAudit = (index: number) => {
    setActiveIssueIndex(index);
    const issue = result.issues[index];
    if (issue && !issue.isStructural && viewTab !== 'highlight') {
      setViewTab('highlight');
    }
  };

  const handleRemoveIssue = (issue: LintIssue) => {
    if (typeof issue.start !== 'number' || typeof issue.end !== 'number') return;
    pushHistory(text);
    const updated = removePhraseCleanly(text, issue.start, issue.end);
    setText(updated);
    setActiveIssueIndex(null);
  };

  const handleReplaceIssue = (issue: LintIssue, replacement: string) => {
    if (typeof issue.start !== 'number' || typeof issue.end !== 'number') return;
    pushHistory(text);
    const updated = text.slice(0, issue.start) + replacement + text.slice(issue.end);
    setText(updated);
    setActiveIssueIndex(null);
  };

  const handleIgnoreIssue = (issue: LintIssue) => {
    const key = makeIgnoreKey(issue);
    setIgnoredKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setActiveIssueIndex(null);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        mode={mode}
        onModeChange={handleModeChange}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="mx-auto w-full max-w-[1260px] flex-1 px-5 sm:px-8 pt-4 pb-16">
        {/* Clean Mobbin-style sub-tab bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 dark:border-neutral-900 pb-3">
          <div className="flex items-center gap-5 text-[14px]">
            <button
              type="button"
              onClick={() => setViewTab('highlight')}
              className={`relative pb-3 -mb-[13px] cursor-pointer transition-colors ${
                viewTab === 'highlight'
                  ? 'font-medium text-neutral-950 dark:text-white border-b-2 border-neutral-950 dark:border-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Pratinjau
            </button>
            <button
              type="button"
              onClick={() => setViewTab('edit')}
              className={`relative pb-3 -mb-[13px] cursor-pointer transition-colors ${
                viewTab === 'edit'
                  ? 'font-medium text-neutral-950 dark:text-white border-b-2 border-neutral-950 dark:border-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Edit teks
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[13px] text-neutral-500 dark:text-neutral-400">
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                title="Urungkan perubahan terakhir (Ctrl+Z)"
                className="inline-flex items-center gap-1 font-medium text-neutral-800 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Urungkan</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyText}
              disabled={!text.trim()}
              className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-400">Tersalin</span>
                </>
              ) : (
                <span>Salin teks</span>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              disabled={!text.trim()}
              title="Unduh hasil suntingan sebagai file Markdown (.md)"
              className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh .md</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (text !== currentModeMeta.beforeSample && text.trim()) pushHistory(text);
                setText(currentModeMeta.beforeSample);
                setUploadedFileName(null);
                setSelectedCategory(null);
                setActiveIssueIndex(null);
                setIgnoredKeys([]);
              }}
              className="hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Contoh kotor
            </button>
            <button
              type="button"
              onClick={() => {
                if (text !== currentModeMeta.afterSample && text.trim()) pushHistory(text);
                setText(currentModeMeta.afterSample);
                setUploadedFileName(null);
                setSelectedCategory(null);
                setActiveIssueIndex(null);
                setIgnoredKeys([]);
              }}
              className="hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Contoh bersih
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.txt,text/plain,text/markdown"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Unggah file
            </button>
            <button
              type="button"
              onClick={() => {
                if (text.trim()) pushHistory(text);
                setText('');
                setUploadedFileName(null);
                setViewTab('edit');
                setSelectedCategory(null);
                setActiveIssueIndex(null);
                setIgnoredKeys([]);
              }}
              className="hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </div>

        {/* Clean 2-Column Layout with generous whitespace */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
          {/* Left: Clean Writing Canvas */}
          <section className="lg:col-span-8">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <div>
                <p className="text-[12px] text-neutral-400 dark:text-neutral-500">
                  Mode {currentModeMeta.label}
                  {uploadedFileName ? ` · ${uploadedFileName}` : ''} · Tersimpan otomatis
                </p>
                <p className="mt-0.5 text-[14px] text-neutral-600 dark:text-neutral-400">
                  {currentModeMeta.description}
                </p>
              </div>
              {viewTab === 'highlight' && result.issues.length > 0 && (
                <span className="hidden sm:inline text-[12px] text-neutral-400 dark:text-neutral-500 shrink-0">
                  Klik frasa bergaris untuk aksi cepat
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/50 p-6 sm:p-8 min-h-[460px]">
              {viewTab === 'edit' ? (
                <textarea
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setActiveIssueIndex(null);
                  }}
                  placeholder="Tempel paragraf skripsi, artikel, atau catatan Bahasa Indonesia di sini..."
                  spellCheck={false}
                  className="w-full min-h-[420px] resize-y bg-transparent text-[15.5px] leading-[1.85] text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none"
                />
              ) : (
                <HighlightPreview
                  text={text}
                  issues={result.issues}
                  ruleset={ruleset}
                  selectedCategory={selectedCategory}
                  activeIssueIndex={activeIssueIndex}
                  onSelectIssue={setActiveIssueIndex}
                  onRemoveIssue={handleRemoveIssue}
                  onReplaceIssue={handleReplaceIssue}
                  onIgnoreIssue={handleIgnoreIssue}
                />
              )}
            </div>
          </section>

          {/* Right: Clean Findings Column */}
          <div className="lg:col-span-4">
            <AuditPanel
              text={text}
              result={result}
              ruleset={ruleset}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              activeIssueIndex={activeIssueIndex}
              onSelectIssue={handleSelectIssueFromAudit}
              ignoredCount={ignoredKeys.length}
              onResetIgnored={() => setIgnoredKeys([])}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
