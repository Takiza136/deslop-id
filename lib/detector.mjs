/**
 * deslop-id Core Detector (Zero-Dependency ES Module)
 * Dipakai bersama oleh CLI (Node.js) dan Web Playground (Browser/Vite).
 */

export const VALID_MODES = ['akademik', 'artikel', 'santai'];

const SEVERITY_WEIGHT = {
  high: 10,
  medium: 6,
  low: 3,
};

/**
 * Hitung indeks baris (1-based) dan kolom (1-based) dari offset karakter.
 */
function offsetToLineCol(text, offset) {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text[i] === '\n') {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: offset - lastNewline };
}

/**
 * Cari rentang fenced code blocks (``` ... ```) agar isi kode tidak ikut dianggap slop bahasa.
 */
function findCodeFenceRanges(text) {
  const ranges = [];
  const fenceRegex = /```[\s\S]*?```/g;
  let match;
  while ((match = fenceRegex.exec(text)) !== null) {
    ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

function isInsideRanges(start, end, ranges) {
  return ranges.some(([rStart, rEnd]) => start >= rStart && end <= rEnd);
}

/**
 * Hilangkan teks di dalam fenced code block untuk kalkulasi statistik kalimat & kata.
 */
function stripCodeFences(text) {
  return text.replace(/```[\s\S]*?```/g, ' ');
}

/**
 * Analisis metrik struktural (em-dash, bold-colon bullets, ritme kalimat).
 */
function analyzeStructure(text, mode) {
  const cleanText = stripCodeFences(text);
  const lines = cleanText.split(/\r?\n/);
  const words = cleanText
    .replace(/[#*_`>[\]()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = words.length;

  // 1. Em-dash count
  const emDashMatches = cleanText.match(/—/g) || [];
  const emDashCount = emDashMatches.length;

  // 2. Bold-colon bullet pattern: - **Label:** explanation
  const boldBulletLines = [];
  lines.forEach((line, idx) => {
    if (/^\s*[-*•]\s+\*\*[^*]{2,45}:\*\*\s+\S+/.test(line) || /^\s*[-*•]\s+\*\*[^*]{2,45}\*\*:\s+\S+/.test(line)) {
      boldBulletLines.push(idx + 1);
    }
  });

  // 3. Sentence length & rhythm
  const rawSentences = cleanText
    .replace(/\r?\n+/g, '. ')
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).filter(Boolean).length >= 3);

  const sentenceLengths = rawSentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const sentenceCount = sentenceLengths.length;
  const avgSentenceLength =
    sentenceCount > 0
      ? Number((sentenceLengths.reduce((a, b) => a + b, 0) / sentenceCount).toFixed(1))
      : 0;

  let sentenceStdDev = 0;
  if (sentenceCount >= 4) {
    const variance =
      sentenceLengths.reduce((acc, len) => acc + (len - avgSentenceLength) ** 2, 0) /
      sentenceCount;
    sentenceStdDev = Number(Math.sqrt(variance).toFixed(1));
  }

  const structuralIssues = [];

  // Em-dash overuse: > 2 per 150 words (or >= 3 in short text)
  const emDashThreshold = Math.max(2, Math.floor(wordCount / 120));
  if (emDashCount > emDashThreshold) {
    structuralIssues.push({
      id: 'struct-emdash-overuse',
      category: 'struktur-robotik',
      severity: 'medium',
      matchedText: `${emDashCount}x tanda "—"`,
      line: null,
      column: null,
      start: null,
      end: null,
      reason: `Terdapat ${emDashCount} tanda em-dash (—) dalam ${wordCount} kata. Penulis Bahasa Indonesia jarang memakai em-dash sesering ini (ciri khas LLM).`,
      suggestion: 'Ganti sebagian em-dash dengan koma, titik, atau tanda kurung biasa.',
      isStructural: true,
    });
  }

  // Bold-colon bullet overuse
  if (boldBulletLines.length >= 3) {
    structuralIssues.push({
      id: 'struct-bold-colon-bullets',
      category: 'struktur-robotik',
      severity: mode === 'akademik' ? 'high' : 'medium',
      matchedText: `${boldBulletLines.length} poin "- **Label:** ..."`,
      line: boldBulletLines[0],
      column: 1,
      start: null,
      end: null,
      reason: `Ditemukan ${boldBulletLines.length} daftar bullet berpola "- **Kata Kunci:** penjelasan" (baris ${boldBulletLines.slice(0, 5).join(', ')}). Ini pola pemformatan otomatis favorit ChatGPT/Claude.`,
      suggestion:
        mode === 'akademik'
          ? 'Ubah daftar bullet tersebut menjadi paragraf naratif yang utuh.'
          : 'Gabungkan sebagian poin menjadi paragraf mengalir agar tidak terlihat seperti slide presentasi AI.',
      isStructural: true,
    });
  }

  // Monotone sentence rhythm
  if (sentenceCount >= 5 && sentenceStdDev < 3.0) {
    structuralIssues.push({
      id: 'struct-monotone-rhythm',
      category: 'struktur-robotik',
      severity: 'low',
      matchedText: `Simpangan baku panjang kalimat: ${sentenceStdDev}`,
      line: null,
      column: null,
      start: null,
      end: null,
      reason: `Panjang ${sentenceCount} kalimat terlalu seragam (rata-rata ${avgSentenceLength} kata, simpangan baku ${sentenceStdDev}). Tulisan manusia biasanya memadukan kalimat pendek dan panjang.`,
      suggestion: 'Variasikan ritme: pecah kalimat panjang atau selipkan kalimat pendek yang tegas.',
      isStructural: true,
    });
  }

  return {
    stats: {
      wordCount,
      lineCount: text.length === 0 ? 0 : text.split(/\r?\n/).length,
      sentenceCount,
      avgSentenceLength,
      sentenceStdDev,
      emDashCount,
      boldBulletCount: boldBulletLines.length,
    },
    structuralIssues,
  };
}

/**
 * Klasifikasi skor slop (0 = bersih, 100 = sangat penuh AI slop).
 */
export function getScoreLabel(score) {
  if (score <= 15) return { label: 'Bersih', level: 'clean' };
  if (score <= 35) return { label: 'Ringan', level: 'low' };
  if (score <= 65) return { label: 'Sedang', level: 'medium' };
  return { label: 'Berat', level: 'high' };
}

/**
 * Jalankan deteksi AI slop Bahasa Indonesia pada teks.
 *
 * @param {string} text - Teks Markdown atau polos yang akan diperiksa.
 * @param {object} ruleset - Isi JSON dari rules/patterns.json.
 * @param {{ mode?: 'akademik' | 'artikel' | 'santai' }} [options]
 */
export function analyzeText(text, ruleset, options = {}) {
  const mode = VALID_MODES.includes(options.mode) ? options.mode : 'akademik';
  const safeText = typeof text === 'string' ? text : '';

  if (!safeText.trim()) {
    return {
      mode,
      score: 0,
      status: getScoreLabel(0),
      stats: {
        wordCount: 0,
        lineCount: 0,
        sentenceCount: 0,
        avgSentenceLength: 0,
        sentenceStdDev: 0,
        emDashCount: 0,
        boldBulletCount: 0,
      },
      summaryByCategory: {},
      issues: [],
    };
  }

  const codeRanges = findCodeFenceRanges(safeText);
  const rawFindings = [];

  for (const rule of ruleset.patterns || []) {
    if (Array.isArray(rule.modes) && !rule.modes.includes(mode)) {
      continue;
    }

    let regex;
    try {
      regex = new RegExp(rule.regex, 'giu');
    } catch {
      continue;
    }

    let match;
    while ((match = regex.exec(safeText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (match[0].length === 0) {
        regex.lastIndex++;
        continue;
      }
      if (isInsideRanges(start, end, codeRanges)) {
        continue;
      }

      const { line, column } = offsetToLineCol(safeText, start);
      rawFindings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity || 'medium',
        matchedText: match[0],
        line,
        column,
        start,
        end,
        reason: rule.reason,
        suggestion: rule.suggestion,
        isStructural: false,
      });
    }
  }

  // Deduplikasi rentang yang tumpang tindih (prioritaskan severity lebih tinggi, lalu match lebih panjang)
  rawFindings.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const sevDiff = (SEVERITY_WEIGHT[b.severity] || 0) - (SEVERITY_WEIGHT[a.severity] || 0);
    if (sevDiff !== 0) return sevDiff;
    return b.end - a.end;
  });

  const spanFindings = [];
  for (const item of rawFindings) {
    const overlaps = spanFindings.some((prev) => item.start < prev.end && item.end > prev.start);
    if (!overlaps) {
      spanFindings.push(item);
    }
  }

  const { stats, structuralIssues } = analyzeStructure(safeText, mode);
  const allIssues = [...spanFindings, ...structuralIssues];

  // Hitung ringkasan per kategori
  const summaryByCategory = {};
  for (const issue of allIssues) {
    summaryByCategory[issue.category] = (summaryByCategory[issue.category] || 0) + 1;
  }

  // Hitung Slop Score (0–100) yang dinormalisasi terhadap panjang teks agar teks panjang tidak langsung mentok 100
  const rawPoints = allIssues.reduce((sum, item) => sum + (SEVERITY_WEIGHT[item.severity] || 5), 0);
  const lengthFactor = Math.max(1, stats.wordCount / 140);
  const normalizedScore = Math.min(100, Math.round(rawPoints / Math.sqrt(lengthFactor)));

  return {
    mode,
    score: normalizedScore,
    status: getScoreLabel(normalizedScore),
    stats,
    summaryByCategory,
    issues: allIssues,
  };
}

/**
 * Format hasil analisis ke laporan Markdown siap salin.
 */
export function formatMarkdownReport(result, ruleset) {
  const lines = [
    `# Laporan Audit \`deslop-id\``,
    ``,
    `- **Mode:** \`${result.mode}\``,
    `- **Slop Score:** **${result.score}/100** (${result.status.label})`,
    `- **Statistik:** ${result.stats.wordCount} kata · ${result.stats.sentenceCount} kalimat · rata-rata ${result.stats.avgSentenceLength} kata/kalimat`,
    `- **Total Temuan:** ${result.issues.length}`,
    ``,
  ];

  if (result.issues.length === 0) {
    lines.push('Tidak ditemukan pola AI slop. Naskah terlihat natural!');
    return lines.join('\n');
  }

  lines.push('## Daftar Temuan', '');
  result.issues.forEach((issue, i) => {
    const catLabel = ruleset?.categories?.[issue.category]?.label || issue.category;
    const loc = issue.line ? `Baris ${issue.line}` : 'Struktur Dokumen';
    lines.push(
      `${i + 1}. **[${issue.severity.toUpperCase()} · ${catLabel}]** (${loc}) — \`${issue.matchedText}\``,
      `   - *Masalah:* ${issue.reason}`,
      `   - *Saran:* ${issue.suggestion}`
    );
  });

  return lines.join('\n');
}
