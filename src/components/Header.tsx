import { Moon, Sun, Check, Terminal } from 'lucide-react';
import { useState } from 'react';
import type { DocMode } from '../types';
import { MODE_OPTIONS } from '../data/presets';

interface HeaderProps {
  mode: DocMode;
  onModeChange: (mode: DocMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Header({ mode, onModeChange, isDark, onToggleTheme }: HeaderProps) {
  const [copiedCli, setCopiedCli] = useState(false);
  const cliSnippet = 'node scripts/check-slop.mjs draft.md --mode akademik';

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliSnippet);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0A0A0A]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1260px] items-center justify-between px-5 sm:px-8">
        {/* Left: minimal brand + mode navigation (Mobbin style) */}
        <div className="flex items-center gap-7">
          <span className="text-[16px] font-semibold tracking-[-0.025em] text-neutral-950 dark:text-white">
            deslop-id
          </span>

          <nav role="tablist" aria-label="Mode penulisan" className="hidden sm:flex items-center gap-5">
            {MODE_OPTIONS.map((opt) => {
              const active = opt.id === mode;
              return (
                <button
                  key={opt.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onModeChange(opt.id)}
                  className={`text-[14px] transition-colors cursor-pointer ${
                    active
                      ? 'font-medium text-neutral-950 dark:text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: clean quiet utilities */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCli}
            title={cliSnippet}
            className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-neutral-100 dark:bg-neutral-900 px-3.5 py-1.5 text-[12px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            {copiedCli ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Perintah CLI tersalin</span>
              </>
            ) : (
              <>
                <Terminal className="h-3.5 w-3.5 text-neutral-400" />
                <span>Salin CLI</span>
              </>
            )}
          </button>

          <a
            href="https://github.com/Takiza136/deslop-id"
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-3 py-1.5 text-[13px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
          >
            GitHub
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Ubah tema"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile mode switcher */}
      <div className="flex sm:hidden items-center gap-4 px-5 pb-3">
        {MODE_OPTIONS.map((opt) => {
          const active = opt.id === mode;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onModeChange(opt.id)}
              className={`text-[13px] cursor-pointer ${
                active
                  ? 'font-medium text-neutral-950 dark:text-white'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    </header>
  );
}
