# Laporan Audit UI/UX Anti-Slop: Sistem Web Remedial Mapel SMP

| Informasi Audit | Detail |
| :--- | :--- |
| **Objek Audit (Before)** | [wireframe-remedial-smp.figcraft](file:///Users/kindtomato/remedial-mapel/design/wireframe-remedial-smp.figcraft) |
| **Hasil Redesign (After)** | [ui-remedial-smp-antislop.figcraft](file:///Users/kindtomato/remedial-mapel/design/ui-remedial-smp-antislop.figcraft) |
| **Metodologi** | `design-taste-frontend` (**tasteskill 2.5.1**) — *one system, plain voice, anti-slop copy & layout* |
| **Tanggal Audit** | 6 Desember 2026 |

---

## 1. Dealt Design System (`tasteskill 2.5.1`)

Hasil eksekusi generator sistem desain (`start.mjs deal --page software --trade saas` & `start.mjs css`):

### 1.1 Pemilihan Palet: `teal-on-paper`
- **Alasan Pemilihan**: Generator `start.mjs deal` mengeluarkan tiga kandidat (*card-pastels* pink `#d0106f`, *teal-on-paper* `#06525c`, *soot-pale-lime* `#0f0f0f`). Opsi pertama (*pink*) ditolak secara sadar karena spektrum merah/merah muda pada sistem ujian remedial SMP berbenturan secara semantik dengan status kritis (**Belum Tuntas** dan **Sisa Waktu Kritis**). **`teal-on-paper`** dipilih karena memberi karakter tinta akademis di atas kertas ujian (`#f7f9f8`), kontras tinggi (`8.7:1`), bebas warna ungu/lavender, dan menjaga 90–95% antarmuka tetap netral.
- **Token Warna Terkunci**:
  - Kanvas studio: `#dce5e3`
  - Latar utama (`--p-bg`): `#f7f9f8`
  - Permukaan kertas (`--p-surface`): `#ebf0ee`
  - Kartu kerja / panel elevated: `#ffffff`
  - Garis batas (*hairline* ~13% tinta): `#cddbde` & `#dde7e8`
  - Tinta utama (`--p-ink`): `#06525c`
  - Tinta baca paragraf & soal: `#0e343a` (*teal-charcoal* gelap, kontras > 12:1, tidak memakai `#000000` murni)
  - Tinta sekunder (`--p-muted`): `#2f737d`
  - Aksen tunggal (`--p-action`): `#06525c` dengan teks `#f7f9f8`
  - Warna status semantik (hanya untuk titik status, timer kritis, dan ketuntasan KKM):
    - Hijau Tuntas / Tersimpan: teks `#166534`, latar `#e6f4ea`, garis `#a7d7b8`
    - Kuning/Amber Revisi / Ragu / Pindah Layar: teks `#92400e`, latar `#fef5e4`, garis `#ebd09b`
    - Merah Belum Tuntas / Timer Kritis: teks `#991b1b`, latar `#fdecec`, garis `#efbaba`

### 1.2 Tipografi & Skala Ukuran Ketat
Pemetaan dari pasangan *dealt* `Sora / Figtree + Martian Mono` ke font sistem macOS terpasang agar **0 *missing fonts*** pada FigCraft:
- **UI & Judul**: `Avenir Next` (`Regular`, `Medium`, `Bold`) dengan *tracking* judul rapat (`-2%`).
- **Angka Tabular & Kode** (NIS, PIN, Token, Timer, Skor, Ukuran File): `Menlo` (`Regular`, `Bold`).
- **Aturan Ukuran Minimum (`system.md`)**: **Tidak ada teks di bawah `13px`** di seluruh layar (label & badge `13px`, input & sel tabel `14px`, soal & opsi jawaban `15px–16px`, judul bagian `20px–26px`, skor hero `48px`).

### 1.3 Voice Card (`copy-voice.md`) — **Tuntas SMP**
```text
Nama Produk : Tuntas SMP (menggantikan nama generik "RemedialKu SMP")
Register    : Akademis-praktis berbahasa Indonesia lugas (tanpa istilah Inggris teknis di sisi siswa)
Orang       : Guru & siswa disapa langsung tanpa basa-basi pemasaran
Aturan Judul: Frasa kata benda yang menamai objek ("Sesi remedial", "Pilih peserta remedial"), tanpa titik dua atau tanda seru
Aturan Tombol: Kata kerja + objek nyata ("Mulai ujian", "Kirim tugas pengganti", "Simpan nilai akhir", "Unduh rekap Excel")
Larangan    : Catatan meta-UX di dalam mockup, teks placeholder kurung siku, badge pelangi, dan singkatan ASCII
```

---

## 2. Temuan Audit Menyeluruh (9 Kategori Slop & Perbaikannya)

| No | Kategori Slop | Temuan pada Wireframe Lama (`wireframe-remedial-smp.figcraft`) | Perbaikan Anti-Slop pada Desain Baru (`ui-remedial-smp-antislop.figcraft`) |
| :---: | :--- | :--- | :--- |
| **1** | **Template AI Generik** | Sidebar gelap `#0F172A` dipadukan tombol biru standar `#2563EB` — tampilan klise *SaaS dashboard* generik. | Diganti ke sistem **`teal-on-paper`**: sidebar kertas ringan `#ebf0ee` dengan garis kanan `1px #cddbde`, aksen tunggal tinta `#06525c`, dan latar `#f7f9f8`. |
| **2** | **Teks Terlalu Kecil (`< 13px`)** | Banyak teks `10px`, `11px`, dan `12px` pada badge, label tabel, keterangan kartu, dan tombol aksi sehingga sulit dibaca di HP anak SMP. | **Seluruh teks dinaikkan minimal `13px`** (`15px–16px` untuk soal dan opsi PG). Angka penting memakai `Menlo` agar sejajar. |
| **3** | **Ledakan Gaya Tombol & Badge Pelangi** | Terdapat 5 gaya tombol berbeda (*primary, secondary, subtle, amber, danger*) dan banyak pill berwarna dalam satu kartu/baris. | Disederhanakan menjadi **1 pasang tombol ketat** (`Primary` isi `#06525c` + `Secondary` putih bergaris `1px #cddbde`) plus tautan teks polos. Status memakai titik indikator netral. |
| **4** | **Kedalaman Kotak Berlebihan (`[nesting]`)** | Kartu di dalam kartu di dalam frame utama (3–4 lapis kotak berborder) pada layar Dashboard Siswa, Editor Soal, dan Panel Koreksi. | Maksimal **2 lapis kotak**; item daftar dipisahkan dengan garis horizontal `1px` (`.rows`) sehingga halaman bernapas dan bersih. |
| **5** | **Placeholder & Catatan Meta-UX di Layar** | Muncul teks `[ Area Lampiran Gambar / Rumus Soal Opsional ]`, `Catatan Alur Mengulang`, dan `Catatan Mode Alternatif` di dalam layar produk. | Dihapus 100%. Diganti **diagram geometri vektor nyata** pada soal Matematika Kelas VIII dan **pratinjau lembar kerja tulisan siswa** pada panel koreksi guru. |
| **6** | **Ikon & Simbol ASCII Kasar** | Memakai `<-`, `->`, `v`, `*` untuk tombol kembali, lanjut, centang checkbox, dan bintang. | Diganti **ikon vektor SVG asli** (`node.create` tipe `vector`) untuk tanda kembali, centang, jam/timer, kamera, unggah, dan mark geometris **Tuntas SMP**. |
| **7** | **Ruang Kosong Mati (`[empty-area]`)** | Pada layar Desktop 1 (4 baris) dan Desktop 4 (4 siswa), hampir 40% area bawah tabel kosong melompong. | Diisi data realistis yang proporsional (**6 sesi remedial** di Desktop 1 dan **7 siswa VIII-B** di Desktop 2 & 4) agar ritme vertikal penuh dan seimbang. |
| **8** | **Input Menyamarkan Diri sebagai Badge** | Kontrol filter dan kotak pencarian (`Cari Nama / NIS...`, `Kelas: VIII-B`) dibuat berbentuk pill badge alih-alih komponen input. | Diubah menjadi **komponen input & selektor bergaya seragam** (`height: 40–42px`, `radius: 8px`, teks `14px`) dengan ikon pencarian vektor. |
| **9** | **Copywriting Tidak Konsisten** | Penamaan `"RemedialKu SMP"`, judul memakai titik dua (`Edit Soal No. 3 — Pilihan Ganda`, `Langkah 3: ...`), dan label belum seragam. | Seluruh judul memakai frasa kata benda bersih (`Daftar sesi remedial`, `Susun soal ujian`, `Pantau dan koreksi`), tombol konsisten kata kerja + objek. |

---

## 3. Perbandingan Before vs After

| Aspek | Wireframe Awal (`wireframe-remedial-smp.figcraft`) | Desain Anti-Slop (`ui-remedial-smp-antislop.figcraft`) |
| :--- | :--- | :--- |
| **Sistem Warna** | Dark Slate `#0F172A` + Generic Blue `#2563EB` | `teal-on-paper` (`#f7f9f8`, `#ebf0ee`, `#06525c`) |
| **Tipografi Minimum** | `10px` (badge/status) — `Helvetica Neue` | Ketat **`>= 13px`** — `Avenir Next` + `Menlo` tabular |
| **Gaya Tombol** | 5 variasi warna tombol | 1 pasang ketat (*Primary Solid* + *Secondary Outline*) + tautan teks |
| **Ikon & Diagram** | Teks ASCII (`<-`, `->`, `v`) & kotak placeholder | Logo resmi Tut Wuri Handayani, ikon vektor SVG proporsional, & diagram persegi panjang SMP nyata |
| **Isi Layar & Kerapatan** | Terdapat ruang kosong besar & catatan meta-UX | 100% UI siap kirim: daftar sesi & kelas lengkap, grafik lingkaran hasil (`88/100`), instruksi *screenshot* guru |
| **Cakupan Layar** | 9 layar (5 Mobile + 4 Desktop, termasuk Tugas Pengganti & Ragu) | 8 layar final teraudit (4 Mobile `390×844` + 4 Desktop `1440×960`, fokus penuh Ujian Ulang PG & Esai) |
