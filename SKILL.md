---
name: deslop-id
description: Bersihkan gaya tulisan AI ("AI slop") khusus Bahasa Indonesia agar terdengar natural, lugas, dan sesuai penutur asli. Mendukung 3 mode penulisan (akademik/skripsi, artikel, santai) serta verifikasi deterministik menggunakan scripts/check-slop.mjs.
---

# deslop-id — Pembersih Gaya Tulisan AI Bahasa Indonesia

Gunakan skill ini saat menyunting atau menulis ulang teks Bahasa Indonesia yang terasa kaku, bertele-tele, atau jelas terlihat seperti hasil generate AI (LLM).

## 1. Pilih Mode Penulisan

Jika pengguna tidak menyebut mode, tentukan dari konteks teks (default: `akademik` untuk skripsi/jurnal/laporan, `artikel` untuk blog/esai, `santai` untuk unggahan sosmed/catatan):

### Mode `akademik` (Skripsi, Jurnal, Laporan Ilmiah)
- **Baku & objektif (EYD V):** Hapus pembuka megah (*"Di era digital saat ini..."*) dan penutup chatbot (*"Semoga bermanfaat"*).
- **Impersonal:** Hindari sapaan *"kita"* atau *"Anda"*; ubah menjadi subjek penelitian atau bentuk pasif (*"Data diuji menggunakan..."*).
- **Jujur terhadap rujukan:** Jangan mengarang sitasi. Jika ada klaim kabur seperti *"banyak penelitian membuktikan..."*, pertahankan klaim spesifiknya dan tambahkan penanda `[butuh sitasi]`.
- **Anti pleonasme & terjemahan kaku:** Hapus *"agar supaya"*, *"para peneliti-peneliti"*, dan penggunaan *"di mana"* / *"yang mana"* yang bukan merujuk tempat.
- **Narasi utuh:** Ubah daftar bullet berpola `- **Label:** penjelasan` menjadi paragraf mengalir kecuali memang daftar prosedural.
- **Jaga istilah teknis:** Jangan mengubah nama metode, variabel, metrik, atau kutipan data angka.

### Mode `artikel` (Blog, Esai, Dokumentasi, LinkedIn)
- **Langsung ke inti:** Potong kalimat pengantar basa-basi; buka langsung dengan masalah, pengalaman, atau fakta spesifik.
- **Variasikan ritme kalimat:** Campur kalimat pendek (5–10 kata) dan sedang (12–20 kata) agar tidak monoton.
- **Konkret, bukan bombastis:** Ganti kata sifat kosong (*krusial*, *transformatif*, *holistik*, *komprehensif*) dengan contoh atau angka nyata.
- **Kurangi format robotik:** Batasi em-dash (`—`), hindari pola *Rule of Three* beruntun, dan hapus emoji dekoratif (🚀✨💡🔥) di setiap subjudul.

### Mode `santai` (Sosmed, Chat, Catatan Pribadi)
- **Bahasa penutur asli:** Buang konektor buku teks (*"oleh karena itu"*, *"dengan demikian"*, *"selanjutnya"*); ganti dengan *"jadi"*, *"makanya"*, atau pisah menjadi kalimat pendek.
- **Ganti sapaan kaku:** Ubah *"Anda"* menjadi *"kamu"*, *"kalian"*, atau hapus jika tidak perlu.
- **Hapus nada menggurui:** Jangan menutup tulisan dengan *"Dengan memahami hal ini, kita dapat..."*.

---

## 2. Tabel Pola Utama yang Wajib Dihindari

| Jangan Tulis (AI Slop) | Ganti Menjadi (Natural) |
| :--- | :--- |
| *"Di era digital saat ini, AI memainkan peran yang sangat krusial..."* | Langsung sebut topik: *"Model klasifikasi citra membantu petani mengenali gejala blas daun lebih awal."* |
| *"Ini bukan hanya soal kecepatan, tetapi juga efisiensi secara komprehensif."* | *"Pemrosesan di sisi klien memangkas waktu tunggu dari 3 detik menjadi 400 milidetik."* |
| *"Banyak penelitian telah membuktikan bahwa metode ini membawa peningkatan yang signifikan."* | *"Evaluasi pada 1.200 citra mencatat kenaikan akurasi 8,4% [butuh sitasi]."* |
| *"Hal ini menggarisbawahi pentingnya pendekatan holistik."* | *"Temuan tersebut menunjukkan perlunya perbaikan pada tahap prapemrosesan citra."* |
| *"Secara keseluruhan, masa depan teknologi ini terlihat sangat cerah."* | *"Pengujian lanjutan masih diperlukan pada kondisi pencahayaan luar ruang."* |

---

## 3. Alur Kerja 2-Pass (Dengan Verifikasi Deterministik)

Saat memiliki akses terminal di repo ini, jalankan alur berikut:

1. **Audit Awal (Pass 1):**
   ```bash
   node scripts/check-slop.mjs <file-draft.md> --mode <akademik|artikel|santai> --json
   ```
   Catat `score`, pola yang terdeteksi per baris, dan metrik struktur (`emDashCount`, `boldBulletCount`, `sentenceStdDev`).

2. **Tulis Ulang (Rewrite):**
   - Perbaiki seluruh temuan di atas sesuai aturan mode yang dipilih.
   - **Jangan mengubah fakta, angka, atau maksud asli penulis.**
   - **Jangan menambah klaim atau referensi fiktif.**

3. **Verifikasi Ulang (Pass 2):**
   Jalankan kembali `scripts/check-slop.mjs` pada hasil revisi dan pastikan **Slop Score** turun ke kategori **Bersih (≤ 15)**.

4. **Laporkan Ringkas:**
   Sampaikan teks hasil revisi beserta perbandingan skor sebelum dan sesudah (mis. `Slop Score: 72 → 0`).
