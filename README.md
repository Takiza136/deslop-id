# deslop-id

**Agent Skill, CLI Detector, dan Web Playground untuk membersihkan gaya tulisan AI (*"AI slop"*) khusus Bahasa Indonesia.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-deslop--id.vercel.app-111111?style=flat-square&logo=vercel)](https://deslop-id.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-525252?style=flat-square)](LICENSE)
[![Node.js](https://img.shields.io/badge/CLI-Node.js_Zero_Deps-2D6A4F?style=flat-square)](scripts/check-slop.mjs)

> **Coba langsung di browser (tanpa install & tanpa API key):** **[https://deslop-id.vercel.app](https://deslop-id.vercel.app)**

Sebagian besar *skill* pembersih tulisan AI di GitHub fokus pada pola bahasa Inggris (*"delve"*, *"tapestry"*, *"pivotal"*). Padahal ciri khas tulisan AI **Bahasa Indonesia** punya pola tersendiri — mulai dari pembuka *"Di era digital saat ini..."*, pola terjemahan *"Bukan hanya X, tetapi juga Y"*, *buzzword* berulang (*krusial*, *komprehensif*, *holistik*), hingga klaim akademik tanpa sitasi.

`deslop-id` menyatukan tiga bentuk dalam satu repositori ringan dengan **satu sumber aturan (`rules/patterns.json` — 54 pola dalam 6 kategori)**:
1. **`SKILL.md`** — Agent Skill siap pakai untuk Antigravity, Claude Code, Cursor, dan Codex.
2. **`scripts/check-slop.mjs`** — Detektor CLI deterministik (Node.js murni, **0 external dependency**).
3. **Web Playground (`v1.0`)** — Antarmuka minimalis (100% *client-side*, tanpa API key, *Light/Dark mode*) lengkap dengan sorotan frasa *inline*, **Popover + Quick Replace 1-klik**, **Undo (`Ctrl+Z`)**, **Auto-save draft**, **Unggah / Unduh `.md`**, dan tombol **Salin Prompt Pembersih** untuk pengguna ChatGPT/Gemini/Claude web.

---

## Perbandingan Before vs After (Mode Akademik / Skripsi)

| Sebelum (`Slop Score: 100/100 · Berat`) | Sesudah (`Slop Score: 0/100 · Bersih`) |
| :--- | :--- |
| *"Di era digital saat ini, kecerdasan buatan memainkan peran yang sangat krusial dalam berbagai aspek kehidupan. Banyak penelitian telah membuktikan bahwa teknologi deep learning bukan hanya mempercepat identifikasi penyakit tanaman, tetapi juga meningkatkan akurasi secara komprehensif."* | *"Deteksi dini penyakit daun padi diperlukan untuk menekan risiko penurunan hasil panen akibat keterlambatan penanganan. Metode Convolutional Neural Network (CNN) diterapkan untuk mengklasifikasikan gejala visual penyakit langsung dari citra daun [butuh sitasi]."* |

---

## 3 Mode Penulisan

| Mode | Cocok Untuk | Fokus Aturan |
| :--- | :--- | :--- |
| `akademik` | Skripsi, jurnal, makalah, laporan ilmiah | Baku (EYD V), impersonal, hapus pembuka/penutup chatbot, tandai klaim tanpa rujukan (`[butuh sitasi]`), ubah bullet `**Label:**` jadi narasi |
| `artikel` | Blog teknis, esai, dokumentasi, LinkedIn | Langsung ke inti, variasi ritme kalimat, hapus buzzword bombastis & emoji klise |
| `santai` | Media sosial, catatan pribadi, chat | Mengalir seperti penutur asli Indonesia, buang konektor buku teks (*"oleh karena itu"*, *"dengan demikian"*) |

---

## 1. Pakai sebagai Agent Skill (`SKILL.md`)

- **Antigravity / Claude Code / Codex:** Salin folder repo ini (atau file `SKILL.md` beserta `rules/` dan `scripts/`) ke direktori *skills* agent Anda, lalu panggil:
  > *"Tolong bersihkan gaya bahasa AI di `draft-bab1.md` pakai skill `deslop-id` mode `akademik`."*
- **ChatGPT / Gemini Web:** Buka Web Playground → tempel teks Anda → klik **Salin Prompt Pembersih (`deslop-id`)** → tempel ke chat AI favorit Anda.

---

## 2. Pakai lewat CLI (Tanpa Install Dependency)

Cukup membutuhkan **Node.js ≥ 18**:

```bash
# Audit draft skripsi
node scripts/check-slop.mjs examples/akademik_before.md --mode akademik

# Audit artikel & keluarkan JSON (untuk dibaca AI Agent)
node scripts/check-slop.mjs examples/artikel_before.md --mode artikel --json

# Mode strict untuk CI / pre-commit (exit code 1 jika skor >= 30)
node scripts/check-slop.mjs draft.md --mode akademik --strict 30

# Pipe langsung dari stdin
echo "Di era digital saat ini, AI memainkan peran krusial." | node scripts/check-slop.mjs --mode artikel
```

---

## 3. Jalankan Web Playground Secara Lokal / Deploy ke Vercel

```bash
npm install
npm run dev
```

Untuk build produksi (otomatis terdeteksi oleh Vercel tanpa konfigurasi tambahan):

```bash
npm run build
```

Jalankan unit test detektor:

```bash
npm test
```

---

## Struktur Repositori

```text
deslop-id/
├── SKILL.md                  # Inti Agent Skill (YAML frontmatter + aturan 3 mode + workflow 2-pass)
├── rules/
│   └── patterns.json         # Kamus 54 pola AI slop Bahasa Indonesia (dipakai CLI & Web)
├── lib/
│   └── detector.mjs          # Core engine zero-dependency (Node.js & Browser)
├── scripts/
│   └── check-slop.mjs        # CLI detektor deterministik
├── tests/
│   └── detector.test.mjs     # Unit test (Node built-in test runner)
├── examples/                 # 3 pasang contoh nyata before/after (akademik, artikel, santai)
└── src/                      # Web Playground (Vite + React + TypeScript + Tailwind CSS)
```

---

## Kontribusi Pola Baru

Punya frasa AI slop Bahasa Indonesia lain yang sering bikin kesal? Cukup tambahkan entri baru di [`rules/patterns.json`](rules/patterns.json), jalankan `npm test` untuk memverifikasi regex, lalu buka Pull Request!

## Lisensi

[MIT](LICENSE) © 2026 Taqiyuddin Dzaky (`@Takiza136`)
