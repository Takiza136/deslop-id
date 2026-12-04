import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, Trash2, EyeOff } from 'lucide-react';
import type { LintIssue, Ruleset } from '../types';

interface HighlightPreviewProps {
  text: string;
  issues: LintIssue[];
  ruleset: Ruleset;
  selectedCategory: string | null;
  activeIssueIndex: number | null;
  onSelectIssue: (index: number | null) => void;
  onRemoveIssue: (issue: LintIssue) => void;
  onReplaceIssue: (issue: LintIssue, replacement: string) => void;
  onIgnoreIssue: (issue: LintIssue) => void;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
}

export function HighlightPreview({
  text,
  issues,
  ruleset,
  selectedCategory,
  activeIssueIndex,
  onSelectIssue,
  onRemoveIssue,
  onReplaceIssue,
  onIgnoreIssue,
}: HighlightPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const markRefs = useRef<Record<number, HTMLElement | null>>({});
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const activeIssue =
    activeIssueIndex !== null && issues[activeIssueIndex] && !issues[activeIssueIndex].isStructural
      ? issues[activeIssueIndex]
      : null;

  // Scroll to active mark when changed
  useEffect(() => {
    if (activeIssueIndex !== null && markRefs.current[activeIssueIndex]) {
      markRefs.current[activeIssueIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeIssueIndex]);

  // Compute popover position anchored to the active <mark>
  useLayoutEffect(() => {
    const computePosition = () => {
      if (activeIssueIndex === null || !activeIssue) {
        setCoords(null);
        return;
      }
      const markEl = markRefs.current[activeIssueIndex];
      const containerEl = containerRef.current;
      if (!markEl || !containerEl) {
        setCoords(null);
        return;
      }

      const markRect = markEl.getBoundingClientRect();
      const containerRect = containerEl.getBoundingClientRect();
      const popoverWidth = Math.min(340, containerRect.width - 16);
      const estimatedHeight = 195;

      const rawLeft = markRect.left - containerRect.left;
      const clampedLeft = Math.max(0, Math.min(rawLeft, containerRect.width - popoverWidth));

      const spaceBelow = window.innerHeight - markRect.bottom;
      const placeAbove = spaceBelow < estimatedHeight + 24 && markRect.top > estimatedHeight + 40;

      const top = placeAbove
        ? markRect.top - containerRect.top - 10
        : markRect.bottom - containerRect.top + 8;

      setCoords({
        top,
        left: clampedLeft,
        placement: placeAbove ? 'top' : 'bottom',
      });
    };

    computePosition();
    window.addEventListener('resize', computePosition);
    return () => window.removeEventListener('resize', computePosition);
  }, [activeIssueIndex, activeIssue, text]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (activeIssueIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectIssue(null);
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      const clickedActiveMark =
        activeIssueIndex !== null && markRefs.current[activeIssueIndex]?.contains(target);
      if (clickedActiveMark) return;
      // Allow clicking another mark to switch directly
      if (target instanceof HTMLElement && target.closest('mark[data-deslop-mark]')) return;
      if (target instanceof HTMLElement && target.closest('aside')) return;
      onSelectIssue(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [activeIssueIndex, onSelectIssue]);

  if (!text.trim()) {
    return (
      <div className="py-20 text-center text-sm text-neutral-400 dark:text-neutral-500">
        Belum ada teks. Pindah ke tab Edit teks atau pilih salah satu contoh di atas.
      </div>
    );
  }

  const spanEntries = issues
    .map((issue, originalIndex) => ({ issue, originalIndex }))
    .filter(
      ({ issue }) =>
        !issue.isStructural &&
        typeof issue.start === 'number' &&
        typeof issue.end === 'number' &&
        issue.end > issue.start
    )
    .sort((a, b) => (a.issue.start as number) - (b.issue.start as number));

  const segments: React.ReactNode[] = [];
  let cursor = 0;

  spanEntries.forEach(({ issue, originalIndex }) => {
    const start = issue.start as number;
    const end = issue.end as number;
    if (start < cursor) return;

    if (start > cursor) {
      segments.push(<span key={`txt-${cursor}`}>{text.slice(cursor, start)}</span>);
    }

    const isFilteredOut = selectedCategory !== null && issue.category !== selectedCategory;
    const isActive = activeIssueIndex === originalIndex;
    const sevClass =
      issue.severity === 'high'
        ? 'mark-high'
        : issue.severity === 'medium'
          ? 'mark-medium'
          : 'mark-low';

    if (isFilteredOut) {
      segments.push(<span key={`dim-${originalIndex}`}>{text.slice(start, end)}</span>);
    } else {
      segments.push(
        <mark
          key={`mark-${originalIndex}`}
          data-deslop-mark="true"
          ref={(el) => {
            markRefs.current[originalIndex] = el;
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectIssue(isActive ? null : originalIndex);
          }}
          className={`cursor-pointer bg-transparent px-[2px] text-inherit transition-colors ${sevClass} ${
            isActive ? 'mark-active' : ''
          }`}
        >
          {text.slice(start, end)}
        </mark>
      );
    }

    cursor = end;
  });

  if (cursor < text.length) {
    segments.push(<span key="txt-end">{text.slice(cursor)}</span>);
  }

  const activeCatLabel = activeIssue
    ? ruleset.categories[activeIssue.category]?.label || activeIssue.category
    : '';

  const severityDot =
    activeIssue?.severity === 'high'
      ? 'bg-red-500'
      : activeIssue?.severity === 'medium'
        ? 'bg-amber-500'
        : 'bg-neutral-400';

  return (
    <div ref={containerRef} className="relative">
      <div className="whitespace-pre-wrap break-words text-[15.5px] leading-[1.85] text-neutral-800 dark:text-neutral-200">
        {segments}
      </div>

      {/* LanguageTool-style inline popover */}
      {activeIssue && coords && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Detail koreksi frasa"
          style={{
            top: coords.top,
            left: coords.left,
            transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
          }}
          className="absolute z-20 w-[340px] max-w-[calc(100%-8px)] rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#141414] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.09)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
              <span className={`h-2 w-2 rounded-full ${severityDot}`} />
              {activeCatLabel}
              {activeIssue.line ? ` · Baris ${activeIssue.line}` : ''}
            </span>
            <button
              type="button"
              onClick={() => onSelectIssue(null)}
              aria-label="Tutup popover"
              className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 text-[14px] font-medium text-neutral-950 dark:text-white break-words">
            “{activeIssue.matchedText}”
          </p>

          <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
            {activeIssue.reason}
          </p>

          <p className="mt-2 rounded-lg bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-[12.5px] leading-relaxed text-neutral-700 dark:text-neutral-300">
            <span className="font-medium text-neutral-950 dark:text-white">Saran: </span>
            {activeIssue.suggestion}
          </p>

          {activeIssue.replacements && activeIssue.replacements.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                Ganti cepat
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {activeIssue.replacements.map((rep) => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => onReplaceIssue(activeIssue, rep)}
                    className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1 text-[12.5px] font-medium text-neutral-900 dark:text-neutral-100 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors cursor-pointer"
                  >
                    {rep}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRemoveIssue(activeIssue)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-950 dark:bg-white px-3 py-1.5 text-[12px] font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus frasa</span>
            </button>

            <button
              type="button"
              onClick={() => onIgnoreIssue(activeIssue)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 text-[12px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
            >
              <EyeOff className="h-3.5 w-3.5 text-neutral-400" />
              <span>Abaikan</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
