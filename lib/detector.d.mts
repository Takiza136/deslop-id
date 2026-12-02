import type { AnalysisResult, DocMode, Ruleset } from '../src/types';

export const VALID_MODES: DocMode[];
export function getScoreLabel(score: number): {
  label: string;
  level: 'clean' | 'low' | 'medium' | 'high';
};
export function analyzeText(
  text: string,
  ruleset: Ruleset,
  options?: { mode?: DocMode }
): AnalysisResult;
export function formatMarkdownReport(result: AnalysisResult, ruleset: Ruleset): string;
