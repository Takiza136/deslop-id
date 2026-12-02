import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AnalysisResult, Ruleset } from '../types';
import { formatMarkdownReport } from '../../lib/detector.mjs';
import { buildDeslopPrompt } from '../data/presets';

interface AuditPanelProps {
  text: string;
  result: AnalysisResult;
  ruleset: Ruleset;
  selectedCategory: string | null;
  onSelectCategory: (cat: string | null) => void;
  activeIssueIndex: number | null;
  onSelectIssue: (index: number) => void;
  ignoredCount: number;
  onResetIgnored: () => void;
}

export function AuditPanel({
  text,
  result,
  ruleset,
  selectedCategory,
  onSelectCategory,
  activeIssueIndex,
  onSelectIssue,
  ignoredCount,
  onResetIgnored,
}: AuditPanelProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const itemRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (activeIssueIndex !== null && itemRefs.current[activeIssueIndex]) {
      itemRefs.current[activeIssueIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeIssueIndex]);

  const activeCategories = Object.entries(result.summaryByCategory);

  const filteredIssues = result.issues
    .map((issue, originalIndex) => ({ issue, originalIndex }))
    .filter(({ issue }) => !selectedCategory || issue.category === selectedCategory);

  const statusColor =
    result.status.level === 'clean'
      ? 'text-emerald-600 dark:text-emerald-400'
      : result.status.level === 'low'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-red-600 dark:text-red-400';

  const handleCopyPrompt = async () => {
    if (!text.trim()) return;
    try {
      const prompt = buildDeslopPrompt(text, result, ruleset);
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleCopyReport = async () => {
    if (!text.trim()) return;
    try {
      const report = formatMarkdownReport(result, ruleset);
      await navigator.clipboard.writeText(report);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <aside className="flex flex-col gap-6 lg:sticky lg:top-20">
      {/* Clean Soft-Gray Summary Surface */}
      <div className="rounded-2xl bg-neutral-100/80 dark:bg-neutral-900 p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[12px] text-neutral-500 dark:text-neutral-400">Slop Score</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[36px] font-semibold leading-none tracking-[-0.03em] text-neutral-950 dark:text-white">
                {result.score}
              </span>
              <span className="text-[13px] text-neutral-400 dark:text-neutral-500">/ 100</span>
            </div>
          </div>

          <div className="text-right">
            <p className={`text-[13px] font-medium ${statusColor}`}>{result.status.label}</p>
            <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-neutral-400">
              {result.issues.length} temuan
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-neutral-500 dark:text-neutral-400">
          <span>{result.stats.wordCount} kata</span>
          <span>·</span>
          <span>{result.stats.sentenceCount} kalimat</span>
          <span>·</span>
          <span>{result.stats.avgSentenceLength} kata/kal</span>
          {ignoredCount > 0 && (
            <>
              <span>·</span>
              <button
                type="button"
                onClick={onResetIgnored}
                className="text-neutral-700 dark:text-neutral-200 underline underline-offset-2 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
              >
                Reset {ignoredCount} diabaikan
              </button>
            </>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrompt}
            disabled={!text.trim()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-950 dark:bg-white px-4 py-2 text-[13px] font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer"
          >
            {copiedPrompt ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Prompt tersalin</span>
              </>
            ) : (
              <span>Salin prompt pembersih</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyReport}
            disabled={!text.trim()}
            title="Salin laporan audit (.md)"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white dark:bg-neutral-800 px-3.5 py-2 text-[13px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-35 transition-colors cursor-pointer"
          >
            {copiedReport ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-neutral-400" />
            )}
            <span>.md</span>
          </button>
        </div>
      </div>

      {/* Category Filter Row */}
      <div>
        {activeCategories.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-neutral-100 dark:border-neutral-900 pb-2.5 text-[13px]">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className={`cursor-pointer transition-colors ${
                selectedCategory === null
                  ? 'font-medium text-neutral-950 dark:text-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Semua ({result.issues.length})
            </button>
            {activeCategories.map(([catId, count]) => {
              const meta = ruleset.categories[catId];
              const isSelected = selectedCategory === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? null : catId)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'font-medium text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  {meta?.label || catId} {count}
                </button>
              );
            })}
          </div>
        )}

        {/* Findings List */}
        <div className="max-h-[480px] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900">
          {filteredIssues.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                {text.trim() ? 'Naskah sudah bersih' : 'Belum ada temuan'}
              </p>
              <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                {text.trim()
                  ? `Tidak ada pola AI slop yang terdeteksi untuk mode ${result.mode}.`
                  : 'Tempel naskah di sebelah kiri untuk mulai memeriksa.'}
              </p>
            </div>
          ) : (
            filteredIssues.map(({ issue, originalIndex }) => {
              const meta = ruleset.categories[issue.category];
              const isActive = activeIssueIndex === originalIndex;

              return (
                <button
                  key={`${issue.id}-${originalIndex}`}
                  ref={(el) => {
                    itemRefs.current[originalIndex] = el;
                  }}
                  type="button"
                  onClick={() => onSelectIssue(originalIndex)}
                  className={`block w-full rounded-xl px-3 py-3.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-neutral-100 dark:bg-neutral-900'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] text-neutral-400 dark:text-neutral-500">
                    <span>{meta?.label || issue.category}</span>
                    <span>{issue.line ? `Baris ${issue.line}` : 'Struktur'}</span>
                  </div>

                  <p className="mt-1 text-[14px] font-medium text-neutral-950 dark:text-white break-words">
                    “{issue.matchedText}”
                  </p>

                  <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                    {issue.suggestion}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
