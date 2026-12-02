#!/usr/bin/env node
/**
 * deslop-id CLI — Detektor gaya tulisan AI ("AI slop") khusus Bahasa Indonesia.
 * Zero external dependencies (Node.js >= 18).
 *
 * Pemakaian:
 *   node scripts/check-slop.mjs <file.md> [--mode akademik|artikel|santai] [--json] [--strict <skor>]
 *   type draft.md | node scripts/check-slop.mjs --mode akademik
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeText, VALID_MODES } from '../lib/detector.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RULES_PATH = path.resolve(__dirname, '../rules/patterns.json');

function printHelp() {
  console.log(`
deslop-id — Detektor pola tulisan AI ("AI slop") Bahasa Indonesia

Pemakaian:
  node scripts/check-slop.mjs <file> [opsi]
  cat draft.md | node scripts/check-slop.mjs [opsi]

Opsi:
  --mode <mode>     Mode pemeriksaan: akademik (default), artikel, santai
  --json            Keluarkan hasil dalam format JSON (cocok untuk AI agent)
  --strict <skor>   Keluar dengan exit code 1 jika Slop Score >= <skor> (mis. --strict 30)
  -h, --help        Tampilkan panduan ini

Contoh:
  node scripts/check-slop.mjs examples/akademik_before.md --mode akademik
  node scripts/check-slop.mjs examples/artikel_before.md --mode artikel --json
`.trim());
}

function parseArgs(argv) {
  const args = {
    file: null,
    mode: 'akademik',
    json: false,
    strict: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '-h' || token === '--help') {
      args.help = true;
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--mode') {
      const next = argv[++i];
      if (!next || !VALID_MODES.includes(next)) {
        console.error(`Error: --mode harus salah satu dari: ${VALID_MODES.join(', ')}`);
        process.exit(2);
      }
      args.mode = next;
    } else if (token === '--strict') {
      const next = Number(argv[++i]);
      if (Number.isNaN(next) || next < 0 || next > 100) {
        console.error('Error: --strict harus berupa angka 0–100');
        process.exit(2);
      }
      args.strict = next;
    } else if (!token.startsWith('-') && !args.file) {
      args.file = token;
    }
  }

  return args;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function formatTerminalOutput(result, ruleset, sourceLabel) {
  const divider = '─'.repeat(62);
  const out = [];

  out.push('');
  out.push(`deslop-id · Audit Naskah Bahasa Indonesia`);
  out.push(divider);
  out.push(`Sumber     : ${sourceLabel}`);
  out.push(`Mode       : ${result.mode}`);
  out.push(`Slop Score : ${result.score}/100 (${result.status.label})`);
  out.push(
    `Statistik  : ${result.stats.wordCount} kata · ${result.stats.sentenceCount} kalimat · rata-rata ${result.stats.avgSentenceLength} kata/kalimat`
  );
  out.push(`Temuan     : ${result.issues.length} pola terdeteksi`);
  out.push(divider);

  if (result.issues.length === 0) {
    out.push('Bersih! Tidak ada pola AI slop yang terdeteksi pada naskah ini.');
    out.push('');
    return out.join('\n');
  }

  const catSummary = Object.entries(result.summaryByCategory)
    .map(([cat, count]) => `${ruleset.categories[cat]?.label || cat}: ${count}`)
    .join(' | ');
  out.push(`Ringkasan  : ${catSummary}`);
  out.push('');

  result.issues.forEach((issue, idx) => {
    const catLabel = ruleset.categories[issue.category]?.label || issue.category;
    const loc = issue.line ? `Baris ${issue.line}` : 'Struktur';
    const sevTag = issue.severity.toUpperCase().padEnd(6);
    out.push(`${idx + 1}. [${sevTag}] ${loc} · ${catLabel}`);
    out.push(`   Teks  : "${issue.matchedText}"`);
    out.push(`   Alasan: ${issue.reason}`);
    out.push(`   Saran : ${issue.suggestion}`);
  });

  out.push('');
  return out.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const ruleset = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'));

  let text = '';
  let sourceLabel = 'stdin';

  if (args.file) {
    const resolved = path.resolve(process.cwd(), args.file);
    if (!fs.existsSync(resolved)) {
      console.error(`Error: File tidak ditemukan: ${args.file}`);
      process.exit(2);
    }
    text = fs.readFileSync(resolved, 'utf8');
    sourceLabel = args.file;
  } else if (!process.stdin.isTTY) {
    text = await readStdin();
  } else {
    printHelp();
    process.exit(0);
  }

  const result = analyzeText(text, ruleset, { mode: args.mode });

  if (args.json) {
    console.log(JSON.stringify({ source: sourceLabel, ...result }, null, 2));
  } else {
    console.log(formatTerminalOutput(result, ruleset, sourceLabel));
  }

  if (args.strict !== null && result.score >= args.strict) {
    process.exit(1);
  }
}

main();
