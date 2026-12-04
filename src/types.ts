export type DocMode = 'akademik' | 'artikel' | 'santai';
export type Severity = 'high' | 'medium' | 'low';

export interface CategoryMeta {
  label: string;
  description: string;
  color: string;
}

export interface PatternRule {
  id: string;
  category: string;
  regex: string;
  severity: Severity;
  modes: DocMode[];
  reason: string;
  suggestion: string;
  replacements?: string[];
}

export interface Ruleset {
  version: string;
  language: string;
  categories: Record<string, CategoryMeta>;
  patterns: PatternRule[];
}

export interface LintIssue {
  id: string;
  category: string;
  severity: Severity;
  matchedText: string;
  line: number | null;
  column: number | null;
  start: number | null;
  end: number | null;
  reason: string;
  suggestion: string;
  replacements: string[];
  isStructural: boolean;
}

export interface AnalysisStats {
  wordCount: number;
  lineCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  sentenceStdDev: number;
  emDashCount: number;
  boldBulletCount: number;
}

export interface AnalysisResult {
  mode: DocMode;
  score: number;
  status: {
    label: string;
    level: 'clean' | 'low' | 'medium' | 'high';
  };
  stats: AnalysisStats;
  summaryByCategory: Record<string, number>;
  issues: LintIssue[];
}
