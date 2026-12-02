import akademikBefore from '../../examples/akademik_before.md?raw';
import akademikAfter from '../../examples/akademik_after.md?raw';
import artikelBefore from '../../examples/artikel_before.md?raw';
import artikelAfter from '../../examples/artikel_after.md?raw';
import santaiBefore from '../../examples/santai_before.md?raw';
import santaiAfter from '../../examples/santai_after.md?raw';
import type { AnalysisResult, DocMode, Ruleset } from '../types';

export interface ModeOption {
  id: DocMode;
  label: string;
  shortLabel: string;
  description: string;
  beforeSample: string;
  afterSample: string;
  promptRules: string[];
}

export const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'akademik',
    label: 'Akademik / Skripsi',
    shortLabel: 'Akademik',
    description: 'Baku (EYD V), impersonal, bebas klise pembuka & klaim tanpa sitasi.',
    beforeSample: akademikBefore.trim(),
    afterSample: akademikAfter.trim(),
    promptRules: [
      'Gunakan Bahasa Indonesia baku sesuai EYD V, lugas, dan objektif.',
      'Hindari sapaan "kita" atau "Anda"; ubah ke bentuk pasif atau subjek ilmiah.',
      'Hapus pembuka/penutup klise AI ("Di era digital saat ini...", "Masa depan terlihat cerah").',
      'Jangan mengarang rujukan; tandai klaim ilmiah umum yang butuh sumber dengan [butuh sitasi].',
      'Ubah daftar bullet berpola "- **Label:** penjelasan" menjadi paragraf naratif utuh.',
      'Hapus pleonasme ("agar supaya", "para peneliti-peneliti") dan "di mana/yang mana" yang bukan merujuk tempat.',
      'Pertahankan seluruh data angka, metode, dan istilah teknis asli tanpa mengubah fakta.',
    ],
  },
  {
    id: 'artikel',
    label: 'Artikel / Blog',
    shortLabel: 'Artikel',
    description: 'Langsung ke inti, ritme kalimat bervariasi, tanpa buzzword bombastis.',
    beforeSample: artikelBefore.trim(),
    afterSample: artikelAfter.trim(),
    promptRules: [
      'Langsung masuk ke pokok bahasan tanpa kalimat pengantar basa-basi.',
      'Variasikan panjang kalimat (padukan kalimat pendek 5–10 kata dengan kalimat sedang) agar ritme natural.',
      'Ganti buzzword AI ("krusial", "komprehensif", "holistik", "transformatif") dengan contoh atau dampak konkret.',
      'Hindari pola terjemahan kaku ("Bukan hanya X, tetapi juga Y", "Mari kita selami lebih dalam").',
      'Kurangi tanda em-dash (—), hindari Rule of Three beruntun, dan hapus emoji dekoratif berlebihan.',
    ],
  },
  {
    id: 'santai',
    label: 'Santai / Sosmed',
    shortLabel: 'Santai',
    description: 'Mengalir seperti penutur asli Indonesia, bebas konektor buku teks kaku.',
    beforeSample: santaiBefore.trim(),
    afterSample: santaiAfter.trim(),
    promptRules: [
      'Tulis dengan gaya percakapan Bahasa Indonesia natural seperti penutur asli.',
      'Buang konektor formal kaku ("oleh karena itu", "dengan demikian", "selanjutnya") dan ganti dengan "jadi", "makanya", atau kalimat pendek.',
      'Ganti sapaan kaku "Anda" menjadi "kamu" atau hapus jika tidak perlu.',
      'Hindari penutup menggurui ("Dengan memahami hal ini, kita dapat...").',
    ],
  },
];

export function getModeMeta(mode: DocMode): ModeOption {
  return MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];
}

/**
 * Susun prompt pembersih siap tempel ke ChatGPT / Gemini / Claude.
 */
export function buildDeslopPrompt(text: string, result: AnalysisResult, ruleset: Ruleset): string {
  const modeMeta = getModeMeta(result.mode);
  const rulesText = modeMeta.promptRules.map((r, idx) => `${idx + 1}. ${r}`).join('\n');

  const findingsBlock =
    result.issues.length > 0
      ? result.issues
          .slice(0, 15)
          .map((issue, idx) => {
            const catLabel = ruleset.categories[issue.category]?.label || issue.category;
            const loc = issue.line ? `Baris ${issue.line}` : 'Struktur';
            return `${idx + 1}. [${catLabel} · ${loc}] "${issue.matchedText}" -> ${issue.suggestion}`;
          })
          .join('\n')
      : 'Tidak ada pola klise terdeteksi secara otomatis, namun tetap rapikan alur kalimat agar terasa natural.';

  return [
    `Tolong sunting dan bersihkan gaya tulisan AI ("AI slop") pada naskah Bahasa Indonesia berikut menggunakan aturan \`deslop-id\` mode **${modeMeta.label}**.`,
    '',
    '### Aturan Penulisan Ulang:',
    rulesText,
    '- Jangan mengubah fakta, angka, atau maksud asli penulis.',
    '- Langsung berikan hasil revisi tanpa basa-basi pembuka atau penutup.',
    '',
    `### Temuan Audit Otomatis (Slop Score saat ini: ${result.score}/100):`,
    findingsBlock,
    '',
    '### Naskah Asli:',
    '"""',
    text.trim(),
    '"""',
  ].join('\n');
}
