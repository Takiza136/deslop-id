import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analyzeText, formatMarkdownReport } from '../lib/detector.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ruleset = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/patterns.json'), 'utf8'));

test('semua regex di rules/patterns.json valid untuk mode Unicode (giu)', () => {
  assert.ok(ruleset.patterns.length >= 30);
  for (const rule of ruleset.patterns) {
    assert.doesNotThrow(() => new RegExp(rule.regex, 'giu'), `Regex gagal dikompilasi: ${rule.id}`);
  }
});

test('mengembalikan skor 0 untuk teks kosong', () => {
  const result = analyzeText('   \n  ', ruleset, { mode: 'akademik' });
  assert.equal(result.score, 0);
  assert.equal(result.status.label, 'Bersih');
  assert.equal(result.issues.length, 0);
});

test('mendeteksi pola AI slop berat pada draft akademik/skripsi', () => {
  const draft = [
    'Di era digital saat ini, kecerdasan buatan memainkan peran yang sangat krusial dalam berbagai aspek kehidupan.',
    'Banyak penelitian telah membuktikan bahwa teknologi ini bukan hanya mempercepat proses, tetapi juga meningkatkan akurasi secara komprehensif.',
    'Hal ini menunjukkan bahwa masa depan pertanian terlihat sangat cerah 🚀.',
  ].join('\n');

  const result = analyzeText(draft, ruleset, { mode: 'akademik' });
  assert.ok(result.score >= 50, `Expected score >= 50, got ${result.score}`);
  const ids = result.issues.map((i) => i.id);
  assert.ok(ids.includes('open-era-digital'));
  assert.ok(ids.includes('buzz-memainkan-peran'));
  assert.ok(ids.includes('acad-klaim-tanpa-sitasi'));
  assert.ok(ids.includes('trans-bukan-hanya-tetapi-juga'));
  assert.ok(ids.includes('close-masa-depan-cerah'));
  assert.ok(ids.includes('struct-emoji-formal'));
});

test('teks akademik bersih mendapat skor rendah (Bersih)', () => {
  const clean = [
    'Pengujian model Convolutional Neural Network dilakukan terhadap 1.200 citra daun padi dari empat kelas penyakit.',
    'Hasil evaluasi menunjukkan akurasi validasi sebesar 92,4% dengan waktu inferensi rata-rata 48 milidetik per citra.',
    'Kesalahan klasifikasi paling banyak terjadi antara bercak coklat dan blas daun karena kemiripan tekstur pada kondisi pencahayaan rendah.',
  ].join('\n');

  const result = analyzeText(clean, ruleset, { mode: 'akademik' });
  assert.ok(result.score <= 15, `Expected clean score <= 15, got ${result.score}`);
  assert.equal(result.status.label, 'Bersih');
});

test('filter mode bekerja: konektor formal ditandai pada mode santai tetapi tidak pada akademik', () => {
  const text = 'Oleh karena itu, kamu perlu mencoba metode ini agar hasilnya lebih rapi.';
  const santai = analyzeText(text, ruleset, { mode: 'santai' });
  const akademik = analyzeText(text, ruleset, { mode: 'akademik' });

  assert.ok(santai.issues.some((i) => i.id === 'trans-oleh-karena-itu-santai'));
  assert.ok(!akademik.issues.some((i) => i.id === 'trans-oleh-karena-itu-santai'));
});

test('mengabaikan teks di dalam fenced code block', () => {
  const md = [
    'Berikut contoh teks uji di dalam kode:',
    '```markdown',
    'Di era digital saat ini, AI memainkan peran krusial secara komprehensif.',
    '```',
  ].join('\n');

  const result = analyzeText(md, ruleset, { mode: 'artikel' });
  assert.equal(result.issues.length, 0);
  assert.equal(result.score, 0);
});

test('mendeteksi pola struktural em-dash dan bold-colon bullets berlebihan', () => {
  const robotic = [
    'Sistem ini cepat — stabil — aman — dan mudah dipakai.',
    '- **Kecepatan:** Memproses data dalam hitungan milidetik.',
    '- **Keamanan:** Melindungi seluruh data pengguna.',
    '- **Skalabilitas:** Mendukung pertumbuhan trafik otomatis.',
  ].join('\n');

  const result = analyzeText(robotic, ruleset, { mode: 'artikel' });
  const ids = result.issues.map((i) => i.id);
  assert.ok(ids.includes('struct-emdash-overuse'));
  assert.ok(ids.includes('struct-bold-colon-bullets'));
});

test('CLI check-slop.mjs mengembalikan JSON valid via stdin', () => {
  const cliPath = path.join(ROOT, 'scripts/check-slop.mjs');
  const output = execFileSync(process.execPath, [cliPath, '--mode', 'artikel', '--json'], {
    input: 'Di era digital saat ini, mari kita selami lebih dalam topik ini.',
    encoding: 'utf8',
  });
  const parsed = JSON.parse(output);
  assert.equal(parsed.mode, 'artikel');
  assert.ok(parsed.issues.length >= 2);
});

test('formatMarkdownReport menghasilkan ringkasan Markdown yang valid', () => {
  const result = analyzeText('Di era digital saat ini, penting untuk dicatat bahwa AI berubah.', ruleset, {
    mode: 'artikel',
  });
  const report = formatMarkdownReport(result, ruleset);
  assert.ok(report.includes('# Laporan Audit `deslop-id`'));
  assert.ok(report.includes('## Daftar Temuan'));
});

test('menghasilkan saran Quick Replace kontekstual (pleonasme, awalan, kapitalisasi)', () => {
  const acad = analyzeText(
    'Petani bekerja keras agar supaya para petani-petani bisa memantau hasil secara komprehensif.',
    ruleset,
    { mode: 'akademik' }
  );

  const agar = acad.issues.find((i) => i.matchedText === 'agar supaya');
  assert.deepEqual(agar?.replacements, ['agar', 'supaya']);

  const para = acad.issues.find((i) => i.matchedText === 'para petani-petani');
  assert.deepEqual(para?.replacements, ['para petani']);

  const komp = acad.issues.find((i) => i.matchedText === 'secara komprehensif');
  assert.deepEqual(komp?.replacements, ['secara menyeluruh', 'secara lengkap']);

  const santai = analyzeText('Oleh karena itu, Anda perlu mencoba cara ini.', ruleset, {
    mode: 'santai',
  });
  const konektor = santai.issues.find((i) => i.id === 'trans-oleh-karena-itu-santai');
  assert.equal(konektor?.replacements[0], 'Jadi');

  const anda = santai.issues.find((i) => i.id === 'trans-anda-santai');
  assert.equal(anda?.replacements[0], 'Kamu');
});

test('mendeteksi 12 pola AI slop baru beserta saran Quick Replace dinamisnya', () => {
  const sample = [
    'Seiring berjalannya waktu, topik ini menjadi sorotan utama dan tak kalah penting.',
    'Tidak hanya itu, perlu diketahui bahwa kegagalan disebabkan oleh fakta bahwa sensor kotor.',
    'Penelitian ini bertujuan untuk dapat menguji berbagai macam varietas dalam rangka untuk akurasi.',
    'Demikianlah pembahasan yang dapat dikatakan bahwa hasilnya sesuai target.',
  ].join('\n');

  const res = analyzeText(sample, ruleset, { mode: 'akademik' });
  assert.equal(ruleset.patterns.length, 54);

  const ids = res.issues.map((i) => i.id);
  for (const expectedId of [
    'open-seiring-berjalannya-waktu',
    'buzz-menjadi-sorotan',
    'buzz-tak-kalah-penting',
    'open-tidak-hanya-itu',
    'trans-perlu-diketahui',
    'trans-fakta-bahwa',
    'acad-dalam-rangka-untuk',
    'acad-berbagai-macam',
    'close-demikianlah-penutup',
    'trans-dapat-dikatakan',
  ]) {
    assert.ok(ids.includes(expectedId), `Pola baru tidak terdeteksi: ${expectedId}`);
  }

  const fakta = res.issues.find((i) => i.id === 'trans-fakta-bahwa');
  assert.deepEqual(fakta?.replacements, ['karena']);

  const bertujuan = res.issues.find((i) => i.matchedText === 'bertujuan untuk dapat');
  assert.deepEqual(bertujuan?.replacements, ['bertujuan untuk']);

  const dalamRangka = res.issues.find((i) => i.matchedText === 'dalam rangka untuk');
  assert.deepEqual(dalamRangka?.replacements, ['untuk', 'guna']);
});
