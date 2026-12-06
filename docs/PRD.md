# Product Requirements Document (PRD): Tuntas SMP — Sistem Web Remedial Ujian Mata Pelajaran SMP

| Informasi Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | **Tuntas SMP** (Sistem Web Remedial Ujian Mata Pelajaran SMP) |
| **Versi Dokumen** | 1.1 (Disinkronkan dengan desain final [ui-remedial-smp-antislop.figcraft](file:///Users/kindtomato/remedial-mapel/design/ui-remedial-smp-antislop.figcraft)) |
| **Status** | Siap Implementasi |
| **Tanggal** | 6 Desember 2026 |
| **Target Jenjang** | Sekolah Menengah Pertama (SMP Kelas VII, VIII, dan IX) |
| **Skala Pengguna** | Ringan: 1 atau beberapa Guru Mapel dalam satu sekolah + Siswa SMP |
| **Identitas Visual** | Logo resmi Tut Wuri Handayani, palet `teal-on-paper` (`#f7f9f8`, `#ebf0ee`, `#06525c`) |
| **Tech Stack Terkunci** | Next.js (App Router), TypeScript, Tailwind CSS, Prisma ORM, Supabase (PostgreSQL + Storage), Vercel |
| **Repositori GitHub** | `https://github.com/fyou00/tuntas-smp` (Public) |

---

## 1. Ringkasan Dokumen & Latar Belakang Masalah

### 1.1 Ringkasan Eksekutif
**Tuntas SMP** adalah aplikasi web ringan yang dirancang khusus untuk mempermudah Guru Mata Pelajaran SMP dalam menyelenggarakan, memantau, menilai, dan merekap **ujian remedial** (susulan / perbaikan nilai Ulangan Harian, PTS, PAS/PAT) bagi siswa yang belum mencapai batas **KKM/KKTP** (*Kriteria Ketercapaian Tujuan Pembelajaran*).

Aplikasi ini berfokus penuh pada pelaksanaan **Ujian Ulang Online** (Pilihan Ganda yang dinilai otomatis dan Esai/Uraian yang dinilai guru) tanpa beban fitur LMS yang berat. Cukup satu guru mapel mendaftar dan langsung dapat membuat sesi ujian remedial dalam hitungan menit, sementara rekan guru mapel lain di sekolah yang sama dapat bergabung dan memakai data master kelas & siswa yang sudah tersedia.

### 1.2 Latar Belakang Masalah di Lapangan SMP
Berdasarkan praktik penyelenggaraan remedial di jenjang SMP, terdapat empat hambatan utama yang berulang setiap masa ujian:
1. **Administrasi Peserta & Nilai Tercecer**: Daftar siswa di bawah KKM sering dicatat terpisah di kertas absen, buku nilai, dan grup WhatsApp, sehingga guru sulit melacak siapa yang sudah mengulang dan siapa yang belum mengerjakan.
2. **Beban Koreksi & Rekap KKM Manual**: Guru menghabiskan banyak waktu mencetak soal susulan di kertas, memeriksa lembar jawaban satu per satu, lalu menghitung ulang secara manual apakah nilai akhir siswa dibatasi plafon KKM, dirata-rata, atau diambil nilai tertinggi.
3. **LMS Besar Terlalu Rumit untuk Kebutuhan Spesifik Remedial**: Platform LMS umum memerlukan penyiapan admin sekolah, kurikulum, serta struktur kursus panjang, padahal kebutuhan utama di lapangan bersifat cepat: satu guru mapel ingin langsung memberi ujian ulang kepada 8–15 siswa di satu kelas.
4. **Hambatan Teknis Siswa SMP**: Banyak siswa SMP tidak hafal email/password pribadi, mengakses ujian lewat HP Android spesifikasi menengah ke bawah dengan kuota terbatas, serta rentan kehilangan progres pengerjaan saat sinyal seluler terputus.

---

## 2. Visi Produk, Tujuan, Batasan (Non-Goals), & Metrik Keberhasilan

### 2.1 Visi Produk
> **"Menyediakan ruang ujian remedial digital yang bisa disiapkan guru SMP dalam waktu kurang dari 10 menit, fleksibel dikerjakan dari lab sekolah maupun HP siswa di rumah, dengan perhitungan nilai akhir KKM/KKTP otomatis yang siap masuk buku nilai."**

### 2.2 Tujuan Utama
1. **Mempercepat penugasan ujian remedial**: Guru dapat memilih peserta secara manual dari daftar kelas secara instan atau mengimpor daftar nilai awal dari Excel/CSV.
2. **Menyediakan mesin ujian ulang yang akurat dan praktis**: Mendukung soal Pilihan Ganda (koreksi otomatis instan) dan Esai/Uraian (koreksi manual cepat oleh guru) beserta gambar soal (seperti diagram geometri atau grafik).
3. **Mendukung kondisi pelaksanaan nyata**: Mendukung pengerjaan serentak/terjadwal di sekolah (timer, token, acak soal, log pindah tab) sekaligus pengerjaan mandiri dari rumah (*take-home* dengan *auto-save* tahan sinyal putus-nyambung).
4. **Menghilangkan kesalahan hitung nilai akhir**: Menyediakan kalkulator nilai akhir KKM/KKTP otomatis di sisi guru yang transparan sesuai aturan masing-masing mapel.

### 2.3 Batasan Ruang Lingkup (Non-Goals v1)
Untuk menjaga produk tetap fokus, ringan, dan cepat selesai, hal-hal berikut **tidak** termasuk dalam ruang lingkup versi 1:
- **Bukan modul pengumpulan PR / unggah foto jawaban siswa**: Fokus murni pada Ujian Ulang Online (Pilihan Ganda & Esai). Tidak ada fitur unggah berkas tugas siswa maupun alur revisi kiriman berulang.
- **Bukan LMS penuh**: Tidak mencakup manajemen materi belajar harian, presensi kelas reguler, jadwal pelajaran, maupun forum diskusi kelas.
- **Tidak terintegrasi langsung dengan Dapodik/e-Rapor**: Pengiriman data ke e-Rapor dilakukan lewat ekspor Excel/CSV yang rapi dan siap salin, bukan integrasi API otomatis.
- **Bukan sistem pengawasan kamera/AI proctoring**: Tidak menggunakan rekaman webcam berkelanjutan atau penguncian OS tingkat *kiosk browser* (cukup deteksi pindah tab/layar berbasis browser).
- **Bukan platform SaaS multi-sekolah komersial di tahap awal**: Fokus pada satu instansi/kelompok guru SMP dalam satu instalasi aplikasi.

### 2.4 Metrik Keberhasilan (Success Metrics)
| Metrik | Target Keberhasilan | Cara Pengukuran |
| :--- | :--- | :--- |
| **Kecepatan Setup Awal Guru** | `< 10 menit` dari daftar akun hingga kelas & siswa siap | Pengujian alur onboarding & import daftar kelas |
| **Waktu Pembuatan Sesi Remedial** | `< 3 menit` untuk membuat sesi dan memilih peserta manual | Pengukuran waktu transaksi dari buat sesi hingga publikasi |
| **Efisiensi Rekap & Hitung KKM** | Berkurang `> 70%` waktu koreksi & olah nilai dibanding cara manual | Perbandingan waktu koreksi PG otomatis + ekspor Excel |
| **Tingkat Kendala Login Siswa** | `< 5%` siswa gagal masuk saat sesi ujian berlangsung | Rasio permintaan reset PIN terhadap total peserta sesi |
| **Tingkat Ketuntasan Tepat Waktu** | `>= 85%` peserta menyelesaikan ujian remedial sebelum tenggat sesi | Persentase `completed_enrollments / total_enrollments` |

---

## 3. Profil Pengguna (Personas) & Matriks Hak Akses (RBAC)

### 3.1 Profil Pengguna (Personas)

1. **Guru Pengelola (Owner / Guru Pertama)**
   - **Deskripsi**: Guru mapel yang pertama kali menginisiasi pemakaian aplikasi (atau koordinator kecil beberapa guru mapel).
   - **Tanggung Jawab**: Menyiapkan data master Kelas & Siswa (bersama), mengundang/membuatkan akun rekan Guru Mapel lain, menonaktifkan akun guru bila perlu, serta menjalankan seluruh aktivitas sebagai Guru Mapel.
2. **Guru Mapel**
   - **Deskripsi**: Pengajar mata pelajaran SMP (Matematika, IPA, Bahasa Indonesia, Bahasa Inggris, IPS, PAI, PPKn, dll.).
   - **Kebutuhan Utama**: Membuat sesi ujian remedial mapelnya sendiri, memilih siswa yang belum tuntas dengan cepat, menyusun soal PG/Esai beserta gambar, memantau siswa yang sedang mengerjakan di kelas, menilai jawaban esai, melihat kalkulasi nilai KKM/KKTP, dan mengunduh rekap Excel/CSV.
   - **Batasan**: Sesi remedial, soal, dan nilai milik Guru Mapel A bersifat privat untuk Guru A (tidak diubah oleh Guru B), sementara data master Kelas & Siswa digunakan bersama agar tidak menginput ulang daftar nama siswa per kelas.
3. **Siswa SMP (Kelas VII–IX, Usia 12–15 Tahun)**
   - **Deskripsi**: Pelajar SMP yang mayoritas mengakses lewat HP Android atau komputer lab sekolah.
   - **Kebutuhan Utama**: Login mudah tanpa email (cukup NIS/NISN dan PIN 6 digit), langsung melihat daftar ujian remedial dari berbagai guru mapel, tampilan soal yang jernih dan nyaman disentuh di HP, tidak panik saat jaringan tersendat, dan dapat langsung mengambil *screenshot* halaman hasil nilai remedial untuk dikirim ke guru sebagai bukti penyelesaian.

### 3.2 Matriks Hak Akses (RBAC)

| Fitur / Sumber Daya | Guru Pengelola (Owner) | Guru Mapel | Siswa SMP |
| :--- | :---: | :---: | :---: |
| Kelola akun Guru Mapel (undang, nonaktifkan, reset) | Penuh (CRUD) | Tidak Ada | Tidak Ada |
| Kelola master Kelas & Siswa bersama | Penuh (CRUD) | Penuh (CRUD) | Lihat profil sendiri |
| Cetak daftar PIN kelas & Reset PIN 1-klik siswa | Ya | Ya | Tidak Ada |
| Kelola daftar Mapel milik sendiri | Penuh (CRUD) | Penuh (CRUD) | Tidak Ada |
| Buat & kelola Sesi Ujian Remedial / Bank Soal | Milik sendiri (CRUD) | Milik sendiri (CRUD) | Tidak Ada |
| Lihat daftar sesi remedial yang ditugaskan | Ya (sesi sendiri) | Ya (sesi sendiri) | Ya (khusus milik sendiri) |
| Kerjakan Ujian Ulang Online (PG & Esai) | Tidak Ada | Tidak Ada | Ya (selama sesi aktif) |
| Koreksi Esai, Hitung Ulang PG, & Olah Nilai KKM | Ya (sesi sendiri) | Ya (sesi sendiri) | Tidak Ada |
| Lihat Nilai Hasil Remedial (Skor Mentah Ujian) | Ya (sesi sendiri) | Ya (sesi sendiri) | Ya (jika toggle rilis aktif) |
| Lihat Nilai Awal & Nilai Akhir Terolah (KKM/KKTP) | Ya (sesi sendiri) | Ya (sesi sendiri) | Tidak Ada (khusus buku nilai guru) |
| Ekspor rekap nilai Excel/CSV | Ya (sesi sendiri) | Ya (sesi sendiri) | Tidak Ada |

---

## 4. Alur Pengguna Utama (User Journeys)

### 4.1 Alur 1: Onboarding & Setup Data Kelas/Siswa Bersama
1. Guru pertama mendaftar sebagai **Guru Pengelola (Owner)** menggunakan email dan kata sandi.
2. Guru membuat daftar **Kelas** (mis. `VII-A`, `VII-B`, `VIII-B`) dan mengisi data **Siswa** dengan dua cara:
   - Tambah manual per siswa atau *copy-paste* daftar nama & NIS.
   - Import template Excel/CSV (`NIS`, `Nama Lengkap`, `Kelas`).
3. Sistem otomatis menghasilkan **PIN 6 digit** untuk tiap siswa (atau mengikuti kolom PIN jika disediakan).
4. Guru dapat mengunduh/mencetak **Kartu Login / Daftar PIN per Kelas** untuk dibagikan di kelas atau wali kelas.
5. Jika ada rekan **Guru Mapel** lain yang ikut memakai aplikasi, Owner membuatkan akun/tautan undangan; guru baru tersebut langsung melihat data Kelas & Siswa yang sudah ada.

### 4.2 Alur 2: Pembuatan Sesi Ujian Remedial & Penentuan Peserta
Guru memilih antara metode utama (**Pilih Manual**) atau metode pendukung (**Import Nilai Awal**):

```mermaid
flowchart TD
    A["Guru Buka Menu Buat Sesi Remedial"] --> B["Isi Info Sesi: Judul, Mapel, KKM/KKTP, Kebijakan Nilai, Mode Sekolah/Mandiri"]
    B --> C{"Cara Tentukan Peserta Remedial"}
    C -->|"Utama: Pilih Manual"| D["Filter Kelas -> Centang Siswa Belum Tuntas -> Isi Nilai Awal Opsional"]
    C -->|"Pendukung: Import CSV/Excel"| E["Upload File NIS & Nilai Awal -> Sistem Auto-Centang Nilai < KKM"]
    E --> F["Guru Tinjau & Edit Centang Secara Manual"]
    D --> G["Susun Soal Pilihan Ganda & Esai (+ Gambar Soal Opsional)"]
    F --> G
    G --> H["Pratinjau HP Siswa -> Simpan Draf atau Publikasikan Sesi"]
```

### 4.3 Alur 3: Pengerjaan Ujian & Bukti Hasil oleh Siswa SMP

```mermaid
sequenceDiagram
    actor S as Siswa SMP
    participant W as Web App (Browser HP/Lab)
    participant API as Server Aplikasi (Next.js + Supabase)

    S->>W: Buka portal login (Logo Tut Wuri Handayani), isi NIS/NISN + PIN 6 digit
    W->>API: Validasi kredensial & rate limit
    API-->>W: Token sesi + Daftar ujian remedial (Kerjakan / Menunggu / Selesai)
    S->>W: Pilih ujian pada tab "Kerjakan"
    opt Memerlukan Token Sesi (Mode Sekolah)
        S->>W: Masukkan kode token 6 karakter
    end
    W->>API: Mulai attempt (catat started_at & ambil soal teracak tanpa kunci PG)
    API-->>W: Daftar soal + sisa waktu server
    loop Selama mengerjakan ujian
        S->>W: Pilih jawaban PG / ketik Esai (navigasi bebas lewat bar nomor soal 1..N)
        W->>W: Simpan lokal (localStorage) instan
        W->>API: Auto-save jawaban berkala (debounce 2-3 detik)
        opt Pindah Tab / Keluar Layar (Mode Terawasi)
            W->>S: Tampilkan banner peringatan pindah layar
            W->>API: Catat integrity_log (timestamp & jenis kejadian)
        end
    end
    S->>W: Klik "Kumpulkan Jawaban" (atau auto-submit saat waktu habis)
    W->>API: Finalisasi attempt & hitung otomatis skor PG
    API-->>W: Tampilkan Halaman Hasil Remedial (Circular Graph skor + rincian PG/Esai)
    S->>W: Ambil screenshot halaman hasil dan kirimkan ke guru mapel
```

### 4.4 Alur 4: Pemantauan, Koreksi Esai, & Rekap Nilai Akhir Guru
1. Guru membuka detail sesi pada menu **Pantau dan Koreksi**.
2. Untuk **Ujian PG murni**, skor otomatis langsung terhitung begitu siswa mengumpulkan jawaban; guru langsung melihat status ketuntasan dan jumlah catatan pindah tab.
3. Untuk **Ujian dengan Esai**, guru memilih baris siswa di tabel pantau lalu membuka panel koreksi cepat di sebelah kanan: membaca jawaban esai (dengan kontrol perbesar/putar bila perlu), mengisi skor esai, dan melihat **pratinjau kalkulasi KKM otomatis** sebelum menekan **Simpan nilai akhir**.
4. Sistem menghitung **Nilai Akhir Terolah** sesuai kebijakan KKM/KKTP sesi dan menyimpannya berdampingan dengan **Nilai Awal** dan **Nilai Remedial Mentah** (khusus di buku nilai guru).
5. Guru dapat menekan **Hitung ulang PG** bila ada revisi kunci jawaban, **Reset PIN** 1-klik bila siswa lupa saat di kelas, dan **Unduh rekap Excel / CSV** untuk dimasukkan ke buku nilai atau e-Rapor.

---

## 5. Spesifikasi Kebutuhan Fungsional (Functional Requirements)

> **Keterangan Prioritas**:
> - **P0 (MVP)**: Wajib ada pada rilis pertama agar siklus ujian remedial berjalan tuntas sesuai 8 layar desain final.
> - **P1 (Fase 2)**: Peningkatan produktivitas guru setelah MVP stabil.
> - **P2 (Fase 3)**: Fitur pengayaan dan kenyamanan tambahan.

### Modul A: Autentikasi & Manajemen Pengguna
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-01** | P0 | Autentikasi Guru (Owner & Rekan Guru Mapel) | Guru dapat mendaftar/login dengan email & kata sandi; sesi aman tersimpan dan dapat logout. |
| **FR-02** | P0 | Manajemen Rekan Guru oleh Owner | Guru Owner dapat membuat akun/mengundang rekan Guru Mapel baru serta menonaktifkan akses guru tertentu tanpa menghapus data kelas bersama. |
| **FR-03** | P0 | Login Siswa dengan NIS/NISN + PIN 6 Digit | Siswa login cukup menggunakan NIS/NISN dan PIN 6 digit (tanpa email). Halaman login menampilkan logo resmi Tut Wuri Handayani dan bersih tanpa blok bantuan tambahan. Percobaan salah beruntun dibatasi (*rate limit*, jeda sementara setelah 5 kali gagal). |
| **FR-04** | P0 | Reset PIN Instan & Cetak Daftar PIN Kelas | Pada sisi Guru, guru dapat melihat/mereset PIN siswa tertentu dengan 1 klik (menghasilkan PIN baru acak atau input PIN khusus) serta mencetak/mengunduh daftar NIS + PIN per kelas dalam format siap cetak. |

### Modul B: Manajemen Master Kelas, Siswa, & Mapel
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-05** | P0 | Data Master Kelas & Siswa Bersama (*Shared*) | Seluruh guru dalam instansi yang sama dapat mengakses daftar kelas (`VII-A`, `VIII-B`, dll.) dan siswa aktif sehingga daftar siswa cukup diinput satu kali. |
| **FR-06** | P0 | Input Manual & Bulk Import Siswa (CSV/Excel) | Guru dapat menambah/mengedit siswa satu per satu atau mengunggah template CSV/XLSX (`NIS`, `Nama`, `Kelas`). Sistem menampilkan pratinjau validasi (deteksi NIS duplikat/kolom kosong) sebelum menyimpan. |
| **FR-07** | P0 | Pengaturan Mata Pelajaran & Default KKM/KKTP | Setiap guru dapat menambah daftar mapel yang diampunya beserta nilai default KKM/KKTP (mis. `75`) agar otomatis terisi saat membuat sesi baru. |
| **FR-07b** | P1 | Kenaikan Kelas & Arsip Tahun Ajaran | Guru Owner dapat memindahkan siswa secara massal ke tingkat kelas baru atau mengarsipkan siswa kelas IX yang lulus. |

### Modul C: Pembuatan Sesi Ujian & Penugasan Peserta
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-08** | P0 | Konfigurasi Sesi Ujian Remedial Fleksibel | Guru dapat mengatur: Judul Sesi, Mapel, Nilai KKM/KKTP sesi, Kebijakan Nilai Akhir (4 rumus), Batas Maksimal Percobaan (`1`, `2`, `3`, atau `Hingga Tuntas`), Status Visibilitas Nilai ke Siswa, serta Deskripsi/Catatan. |
| **FR-09** | P0 | Pengaturan Mode Pelaksanaan (Sekolah vs Mandiri) | Guru dapat memilih rentang waktu (`Tanggal/Jam Buka` & `Batas Waktu/Deadline`), durasi timer (opsional pada mode mandiri, wajib pada mode terjadwal), kode token sesi (opsional), pengacakan soal & opsi PG, serta toggle deteksi pindah tab. |
| **FR-10** | P0 | Penugasan Peserta Manual (*Primary Flow*) | Pada langkah pilih peserta, guru dapat memfilter per kelas, mencari nama/NIS secara cepat, mencentang siswa yang wajib remedial (atau "Pilih semua di kelas ini"), serta mengisi kolom `Nilai Awal` langsung secara inline (opsional). |
| **FR-11** | P0 | Penugasan Peserta via Import Nilai Awal CSV/Excel (*Secondary Flow*) | Guru dapat mengunggah file CSV/XLSX berisi minimal kolom `NIS` dan `Nilai Awal`. Sistem mencocokkan NIS ke data master siswa, otomatis mencentang siswa dengan `Nilai Awal < KKM/KKTP`, menampilkan daftar NIS yang tidak dikenali (bila ada), dan mengizinkan guru mengubah centang secara manual sebelum menyimpan. |

### Modul D: Editor Soal Ujian Ulang & Bank Soal Ringan
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-12** | P0 | Pembuatan Soal Pilihan Ganda (PG) & Esai | Guru dapat menambahkan soal bertipe **Pilihan Ganda** (opsi A–D standar SMP, 1 kunci jawaban benar, bobot poin) dan **Esai/Uraian** (bobot poin maksimal, panduan rubrik opsional) dalam satu sesi yang sama. |
| **FR-13** | P0 | Dukungan Gambar Soal/Opsi & Format Teks Dasar | Guru dapat menyisipkan gambar (JPG/PNG/WebP, disimpan di Supabase Storage) pada pertanyaan maupun pilihan jawaban, serta memakai format teks dasar (tebal, miring, pangkat/subskrip untuk rumus IPA/Matematika). |
| **FR-14** | P0 | Pratinjau Ujian Tampilan HP Siswa | Sebelum mempublikasikan sesi, guru dapat melihat pratinjau tampilan soal seperti yang akan dilihat siswa di layar HP `390px`. |
| **FR-15** | P1 | Bank Soal Pribadi & Salin Soal Antar-Sesi | Guru dapat mengimpor atau menyalin butir soal dari sesi remedial sebelumnya atau dari bank soal pribadi miliknya ke sesi baru. |

### Modul E: Pelaksanaan Ujian Siswa, Pengawasan Integritas, & Halaman Hasil
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-16** | P0 | Dashboard Siswa Sederhana (3 Tab Status) | Halaman utama siswa menampilkan tiga tab garis bawah yang bersih: **Kerjakan**, **Menunggu**, dan **Selesai**, berisi daftar kartu ujian remedial dengan judul, nama guru, durasi, token/mode mandiri, batas waktu, dan tombol `Mulai ujian`. |
| **FR-17** | P0 | Antarmuka Ujian Ramah HP (Tanpa Tombol Ragu) | Halaman ujian mendukung tampilan responsif mulai `360px–390px`, bar nomor soal di bagian atas (`Sudah dijawab` hijau, `Aktif` teal solid, `Belum dijawab/Dilewati` netral — **tanpa status/tombol Ragu**), tombol opsi PG besar (`height >= 48px`), *countdown timer* sinkron dengan server, serta footer bersih berisi tepat 2 tombol (`Sebelumnya` & `Berikutnya` dengan jarak `16px`, tanpa border kartu). |
| **FR-18** | P0 | *Auto-Save* & Pemulihan Sesi Terputus | Setiap perubahan jawaban tersimpan di `localStorage` secara instan dan dikirim ke server dengan *debounce* 2–3 detik. Tersedia indikator titik status (`Tersimpan otomatis`). Jika halaman di-refresh, jawaban dan sisa waktu tetap utuh. |
| **FR-19** | P0 | Pengawasan Mode Sekolah (Token, Acak, & Deteksi Pindah Tab) | Jika diaktifkan guru: (1) siswa wajib memasukkan token 6 karakter sebelum mulai, (2) urutan soal & opsi PG diacak konsisten per attempt siswa, (3) perpindahan tab/jendela (`visibilitychange`/`blur`) memunculkan banner peringatan di dalam area konten (ber-margin `20px` & `border-radius: 8px`) dan mencatat timestamp kejadian di log server. |
| **FR-20** | P0 | Halaman Hasil Remedial Siswa (*Circular Graph* + Instruksi Screenshot) | Setelah nilai dirilis/selesai, halaman hasil menampilkan: **Circular Progress Graph** skor hasil remedial (`0–100`), judul mapel & KKM, rincian percobaan (`Percobaan ke`, `Pilihan ganda`, `Esai uraian`, `Waktu selesai`), dan kartu instruksi bagi siswa untuk mengambil tangkapan layar (*screenshot*) lalu mengirimkannya ke guru mapel. Halaman ini **tidak** menampilkan nilai awal, nilai akhir olahan rapor, catatan guru, maupun daftar riwayat bawah. |

### Modul F: Pemantauan, Koreksi Esai, Kalkulasi Nilai KKM/KKTP, & Ekspor Guru
| ID | Prioritas | Kebutuhan | Acceptance Criteria (Kriteria Penerimaan) |
| :--- | :---: | :--- | :--- |
| **FR-21** | P0 | Pemantauan Langsung Guru (*Live Monitoring*) | Pada tabel pantau sesi, guru melihat daftar peserta lengkap dengan `NIS`, `Nilai Awal`, `Skor Mentah`, `Nilai Akhir`, jumlah `Pindah Tab`, status (`Tuntas`, `Koreksi esai`, `Belum tuntas`, `Sedang ujian`, `Belum mulai`), serta tombol aksi cepat termasuk `Reset PIN`. |
| **FR-22** | P0 | Penilaian Otomatis PG & Panel Koreksi Esai Cepat | Soal PG dinilai otomatis begitu attempt selesai (`Skor_PG`). Untuk soal Esai, guru menilai lewat panel samping kanan, memasukkan skor per butir/total esai, dan melihat pratinjau langsung kalkulasi nilai akhir sebelum klik `Simpan nilai akhir` atau `Simpan draf`. |
| **FR-23** | P0 | Kalkulator Nilai Akhir KKM/KKTP (4 Kebijakan) | Sistem menghitung `Nilai Remedial Mentah`, `Nilai Akhir Terolah`, dan `Status Ketuntasan` (`Tuntas` bila `Nilai Remedial Mentah >= KKM/KKTP`) sesuai kebijakan sesi pada dashboard dan rekap guru. |
| **FR-24** | P0 | Dukungan Mengulang (*Multi-Attempt*) & Hitung Ulang Kunci | Jika siswa mendapat nilai `< KKM` dan masih memiliki kuota percobaan, siswa dapat memulai percobaan baru. Jika guru memperbaiki kunci jawaban PG setelah sesi selesai, tersedia tombol **Hitung ulang PG** untuk memperbarui skor semua peserta. |
| **FR-25** | P0 | Ekspor Rekap Nilai ke Excel (.xlsx) & CSV | Guru dapat mengunduh rekap nilai per sesi (dapat difilter per kelas) berisi kolom: `NIS`, `Nama Siswa`, `Kelas`, `Nilai Awal`, `Jumlah Percobaan`, `Nilai Remedial Mentah`, `Nilai Akhir Terolah`, `Kebijakan Nilai`, `Status Ketuntasan`, `Pindah Tab`, `Waktu Selesai`. |
| **FR-26** | P1 | Koreksi Esai per Butir Soal (*Speed Grading*) & Gelombang Lanjutan | Guru dapat menilai satu nomor soal esai untuk seluruh siswa secara berurutan, serta membuat sesi remedial gelombang ke-2 dengan 1 klik yang otomatis mengundang seluruh siswa berstatus `Belum Tuntas`. |

---

## 6. Aturan Bisnis & Penanganan Edge Cases

### 6.1 Formula Perhitungan Nilai Akhir (KKM/KKTP)
Sistem menyimpan tiga nilai secara terpisah di basis data dan buku nilai guru untuk transparansi (sedangkan siswa hanya melihat **`Nilai_Remedial`** pada layar hasil):
- **`Nilai_Awal`**: Nilai ujian utama sebelum remedial (opsional saat pilih manual, wajib saat import nilai).
- **`Nilai_Remedial`**: Skor mentah hasil ujian ulang remedial (skala `0–100`, hasil penjumlahan poin PG + Esai).
- **`Nilai_Akhir`**: Nilai akhir terolah yang dipakai guru untuk buku nilai / e-Rapor.

Penentuan ketuntasan: Siswa dinyatakan **`Tuntas`** apabila **`Nilai_Remedial >= KKM`**.

| Kebijakan Nilai Akhir | Rumus Perhitungan | Contoh (`KKM = 75`, `Awal = 55`) |
| :--- | :--- | :--- |
| **1. Maksimal KKM/KKTP** *(Default)* | Jika `Nilai_Remedial >= KKM` maka `Nilai_Akhir = KKM`; jika belum tuntas maka `Nilai_Akhir = max(Nilai_Awal ?? 0, Nilai_Remedial)` | Remedial `88` -> Akhir `75`<br>Remedial `68` -> Akhir `68`<br>Remedial `40` -> Akhir `55` |
| **2. Rata-rata Awal & Remedial** | Jika `Nilai_Awal` tersedia: `Nilai_Akhir = round((Nilai_Awal + Nilai_Remedial) / 2)`. *(Lihat edge case 6.2 no. 3 jika `Nilai_Awal` kosong)* | Remedial `85` -> Akhir `70`<br>Remedial `95` -> Akhir `75` |
| **3. Nilai Tertinggi** | `Nilai_Akhir = max(Nilai_Awal ?? 0, Nilai_Remedial)` | Remedial `84` -> Akhir `84`<br>Remedial `45` -> Akhir `55` |
| **4. Nilai Remedial Terbaru** | `Nilai_Akhir = Nilai_Remedial` (nilai dari percobaan terakhir yang dinilai) | Remedial `84` -> Akhir `84`<br>Remedial `50` -> Akhir `50` |

> **Catatan Multi-Attempt**: Jika sesi mengizinkan > 1 percobaan, sistem memilih nilai dari **percobaan dengan skor tertinggi** sebagai `Nilai_Remedial` final (kecuali pada kebijakan *Nilai Remedial Terbaru* yang memakai percobaan terakhir yang diselesaikan).

### 6.2 Penanganan Edge Cases Khusus Konteks SMP

1. **Waktu Ujian Habis atau Browser Tertutup Mendadak**
   - Batas waktu efektif siswa adalah waktu paling awal antara `(started_at + duration_minutes)` dan `session.end_at`.
   - Saat timer habis di client maupun saat batas waktu server terlewati (+ *grace period* 60 detik), sistem otomatis menutup attempt (`AUTO_SUBMITTED`) dan langsung menilai seluruh jawaban terakhir yang sudah tersinkron.
2. **Koneksi Internet Siswa Putus di Tengah Ujian**
   - Setiap jawaban yang dipilih/diketik siswa disimpan langsung ke `localStorage` browser.
   - Indikator status di header memberi tahu siswa status sinkronisasi; begitu sinyal pulih, antrean jawaban otomatis dikirim ke server.
3. **Guru Memilih Kebijakan "Rata-rata", tetapi `Nilai_Awal` Belum Diisi (Input Manual)**
   - Saat guru memilih kebijakan *Rata-rata*, UI menampilkan peringatan sorot pada baris siswa yang kolom `Nilai Awal`-nya masih kosong.
   - Jika kalkulasi dijalankan sementara `Nilai_Awal` masih kosong, sistem tidak gagal (*error*) dan tidak menganggap `Nilai_Awal = 0` (yang akan menjatuhkan nilai siswa), melainkan sementara memakai `Nilai_Remedial` disertai penanda **`Butuh Nilai Awal`**. Begitu guru mengisi `Nilai_Awal`, nilai akhir langsung terhitung ulang otomatis.
4. **Siswa Lupa PIN Sesaat Sebelum Ujian di Lab / Kelas**
   - Guru tidak perlu membuka database atau mengirim email. Cukup klik **Reset PIN** pada baris siswa di tabel pantau sesi (atau daftar kelas) -> PIN baru langsung tampil di layar guru untuk diberikan ke siswa.
5. **Gangguan Notifikasi HP Tidak Sengaja pada Deteksi Pindah Tab**
   - Secara *default*, deteksi pindah tab hanya **mencatat log & menampilkan banner peringatan** kepada siswa (bukan langsung memblokir atau menghentikan ujian pada pelanggaran pertama), sehingga siswa tidak terdiskualifikasi akibat notifikasi sistem HP. Guru dapat mengaktifkan opsi *auto-submit setelah N pelanggaran* (mis. 5 kali) bila ingin pengawasan lebih ketat.
6. **Guru Merevisi Soal / Kunci Jawaban Setelah Ada Siswa Submit**
   - Jika kunci jawaban PG diubah setelah ada kiriman masuk, guru menekan tombol **Hitung ulang PG** untuk memperbarui skor mentah dan nilai akhir seluruh peserta terdampak secara serentak.

---

## 7. Kebutuhan Non-Fungsional (NFR) & Panduan Desain Final

### 7.1 Kontrak Desain Antarmuka (`teal-on-paper` Anti-Slop)
Berdasarkan hasil audit desain pada [UI-AUDIT-ANTISLOP.md](file:///Users/kindtomato/remedial-mapel/docs/UI-AUDIT-ANTISLOP.md) dan implementasi di [ui-remedial-smp-antislop.figcraft](file:///Users/kindtomato/remedial-mapel/design/ui-remedial-smp-antislop.figcraft):
- **Palet Warna**: Latar kertas `#f7f9f8`, permukaan/sidebar `#ebf0ee`, kartu `#ffffff`, garis batas tipis `1px` `#cddbde`/`#dde7e8`, tinta aksen tunggal `#06525c`, tinta baca `#0e343a`. Warna hijau/amber/merah hanya dipakai secara hemat untuk titik status, timer kritis, dan grafik hasil.
- **Tipografi & Ukuran Minimum**: **Tidak ada teks di bawah `13px`** di seluruh aplikasi (`13px` label/meta, `14px` kontrol/tabel, `15px–16px` soal & opsi PG). Angka tabular (NIS, PIN, token, timer, skor) memakai font monospace.
- **Satu Sistem Komponen**: Tepat 1 pasang tombol (*Primary Solid* `#06525c` + *Secondary Outline* putih bergaris `1px`) plus tautan teks polos; kedalaman kotak maksimal 2 lapis dengan *hairline dividers*; ikon SVG proporsional; *equal left/right margins* (`20px` di mobile `390px`, `32px` di desktop `1440px`).
- **Aset Resmi**: Logo Tut Wuri Handayani tersemat di halaman login siswa dan sidebar portal guru.
- **Bahasa Antarmuka**: 100% Bahasa Indonesia yang lugas, ramah bagi siswa SMP (kelas VII–IX), tanpa istilah teknis bahasa Inggris di layar siswa.

### 7.2 Performa & Kapasitas
- **Konkurensi Sesi Sekolah**: Mampu melayani minimal `150 siswa` mengerjakan ujian secara bersamaan dalam 1–4 kelas tanpa penurunan performa berarti.
- **Waktu Respons**: Waktu muat halaman utama siswa `< 2 detik` pada koneksi 4G standar; permintaan *auto-save* jawaban `< 500 ms`.

### 7.3 Keamanan & Privasi Data
- **Kunci Jawaban Aman**: Kunci jawaban PG (`correct_option_key`) **tidak pernah dikirim** dalam respons API ke browser siswa selama attempt masih aktif.
- **Validasi Timer Sisi Server**: Penentuan keterlambatan dan batas durasi selalu mengacu pada jam server (`UTC` yang ditampilkan dalam zona waktu sekolah `WIB/WITA/WIT`), tidak mempercayai jam lokal HP siswa.
- **Keamanan Kredensial**: Kata sandi guru dan PIN siswa disimpan dalam bentuk *hash* kriptografis (`bcrypt`/`argon2`), disertai *rate limiting* pada endpoint login siswa agar NIS+PIN tidak dapat ditebak secara *brute-force*.

---

## 8. Desain Data Konseptual (ERD & Kamus Entitas)

### 8.1 Diagram Hubungan Entitas (ERD — 10 Entitas Inti)

```mermaid
erDiagram
    TEACHER ||--o{ SUBJECT : owns
    TEACHER ||--o{ REMEDIAL_SESSION : creates
    SUBJECT ||--o{ REMEDIAL_SESSION : categorizes
    CLASS_GROUP ||--o{ STUDENT : contains
    REMEDIAL_SESSION ||--o{ REMEDIAL_ENROLLMENT : assigns
    STUDENT ||--o{ REMEDIAL_ENROLLMENT : participates
    REMEDIAL_SESSION ||--o{ QUESTION : contains
    REMEDIAL_ENROLLMENT ||--o{ SUBMISSION_ATTEMPT : records
    SUBMISSION_ATTEMPT ||--o{ ANSWER_ITEM : stores
    QUESTION ||--o{ ANSWER_ITEM : evaluated_for
    SUBMISSION_ATTEMPT ||--o{ INTEGRITY_LOG : logs
```

### 8.2 Ringkasan Entitas & Atribut Utama

| Entitas | Peran | Atribut Kunci Penting |
| :--- | :--- | :--- |
| **`teachers`** | Akun guru pengelola & rekan guru mapel | `id`, `name`, `email`, `password_hash`, `role` (`OWNER` \| `TEACHER`), `is_active`, `created_at` |
| **`class_groups`** | Data master kelas bersama (VII–IX) | `id`, `name` (mis. `VIII-B`), `grade_level` (`7` \| `8` \| `9`), `academic_year` |
| **`students`** | Data master siswa SMP bersama | `id`, `class_id`, `nis` (unik), `full_name`, `pin_hash`, `is_active` |
| **`subjects`** | Daftar mapel & KKM default per guru | `id`, `teacher_id`, `name`, `default_kkm` |
| **`remedial_sessions`** | Konfigurasi sesi ujian remedial | `id`, `teacher_id`, `subject_id`, `title`, `mode` (`SCHEDULED` \| `TAKE_HOME`), `status` (`DRAFT` \| `ACTIVE` \| `CLOSED`), `kkm`, `grading_policy` (`MAX_KKM` \| `AVERAGE` \| `HIGHEST` \| `LATEST`), `max_attempts`, `duration_minutes`, `start_at`, `end_at`, `access_token`, `shuffle_questions`, `shuffle_options`, `track_tab_switch`, `max_tab_violations`, `show_score_to_student` |
| **`remedial_enrollments`** | Daftar peserta & ringkasan nilai per siswa | `id`, `session_id`, `student_id`, `initial_score` (nullable), `raw_remedial_score` (nullable), `final_score` (nullable), `is_passed` (boolean), `status` (`NOT_STARTED` \| `IN_PROGRESS` \| `SUBMITTED` \| `GRADED`) |
| **`questions`** | Butir soal ujian ulang PG/Esai | `id`, `session_id`, `order_index`, `type` (`MCQ` \| `ESSAY`), `prompt_html`, `image_url`, `options_json` (opsi A–D + gambar opsi), `correct_option_key`, `max_points`, `explanation_text`, `rubric_note` |
| **`submission_attempts`** | Riwayat tiap percobaan ujian siswa | `id`, `enrollment_id`, `attempt_number`, `status` (`IN_PROGRESS` \| `SUBMITTED` \| `AUTO_SUBMITTED` \| `GRADED`), `started_at`, `submitted_at`, `mcq_score`, `essay_score`, `computed_score`, `tab_switch_count` |
| **`answer_items`** | Jawaban per soal pada suatu attempt | `id`, `attempt_id`, `question_id`, `selected_option_key`, `essay_answer`, `awarded_points`, `grader_note` |
| **`integrity_logs`** | Log peristiwa pindah tab / keluar layar | `id`, `attempt_id`, `event_type` (`TAB_HIDDEN` \| `WINDOW_BLUR`), `occurred_at` |

---

## 9. Arsitektur Teknis Terkunci (Next.js + Supabase + Vercel)

| Lapisan | Teknologi Terkunci | Detail & Alasan Pemilihan |
| :--- | :--- | :--- |
| **Aplikasi Web (Fullstack)** | **Next.js (App Router) + TypeScript + Tailwind CSS** | Satu repositori frontend & Route Handlers/Server Actions; *mobile-first* cepat di HP Android murah; kompatibel penuh dengan Vercel. |
| **Database Relasional** | **Supabase PostgreSQL** + **Prisma ORM** | Skema relasional kuat untuk nilai/attempt; memakai *connection pooling* (`DATABASE_URL` port `6543` / PgBouncer) untuk runtime serverless Vercel dan `DIRECT_URL` (port `5432`) untuk `prisma migrate`. |
| **Penyimpanan Gambar Soal** | **Supabase Storage** | Menyimpan gambar lampiran soal dan opsi jawaban guru di bucket terstruktur tanpa membebani database. |
| **Import/Ekspor Excel & CSV** | **SheetJS (`xlsx`)** + **PapaParse** | Mendukung file `.xlsx` dan `.csv` langsung untuk import siswa, import nilai awal, dan ekspor rekap nilai guru. |
| **Hosting & CI/CD** | **Vercel** + **GitHub (`fyou00/tuntas-smp`)** | Deployment otomatis dari branch `main` dengan preview URL tiap perubahan. |

---

## 10. Roadmap Implementasi Bertahap & Mitigasi Risiko

### 10.1 Roadmap Rilis

| Fase | Fokus Rilis | Ruang Lingkup Fitur |
| :--- | :--- | :--- |
| **Fase 1: MVP (P0)** | Siklus ujian remedial lengkap siap pakai di kelas & rumah (8 layar final) | Autentikasi Guru & Siswa (`NIS + PIN 6 digit` + Reset PIN 1-klik, logo Tut Wuri Handayani); Master Kelas & Siswa Bersama (+ Import CSV/Excel); Buat Sesi Ujian Remedial + Pilih Peserta Manual (`Nilai Awal` inline) + Import Nilai Awal; Editor Soal PG/Esai (+ gambar soal Supabase Storage); Ujian Mobile-First (tanpa Ragu, timer server, acak soal, autosave, banner & log pindah tab); Hasil Remedial (*Circular Graph* skor mentah + instruksi screenshot); Pantau, Koreksi Esai cepat, Kalkulator 4 kebijakan KKM/KKTP, Hitung Ulang PG, & Ekspor Excel/CSV. |
| **Fase 2: Produktivitas Guru (P1)** | Menghemat waktu persiapan & koreksi ulang | Bank Soal & salin soal antar-sesi; Koreksi Esai per butir soal (*speed grading*); Buat sesi remedial gelombang ke-2 otomatis (1-klik untuk siswa belum tuntas); Analitik butir soal tersulit; Kenaikan kelas & arsip tahun ajaran. |
| **Fase 3: Pengayaan (P2)** | Pengalaman belajar & komunikasi tambahan | Tampilan pembahasan soal opsional setelah siswa tuntas; Dukungan PWA/*offline caching* lebih agresif; Generator pesan ringkas jadwal remedial siap salin ke WhatsApp grup kelas. |

### 10.2 Risiko & Strategi Mitigasi

| Risiko | Dampak | Strategi Mitigasi |
| :--- | :--- | :--- |
| **Siswa lupa PIN tepat saat ujian di sekolah** | Sesi ujian terhambat dan guru kewalahan | Fitur **Reset PIN 1-klik** langsung di tabel pantau sesi guru + cetak daftar PIN per kelas. |
| **Sinyal HP/WiFi sekolah putus di tengah ujian** | Jawaban siswa hilang atau gagal tersubmit | Simpan jawaban instan di `localStorage`, *auto-save* berkala saat online, dan *grace period* 60 detik pada server. |
| **Koneksi serverless Vercel kehabisan koneksi DB** | Error *timeout* saat banyak siswa submit bersamaan | Gunakan Supabase Transaction Pooler (`DATABASE_URL`) untuk runtime Prisma Client di Vercel. |
| **Perbedaan aturan KKM antar guru/mapel** | Guru enggan memakai sistem karena rumus tidak cocok | Sediakan 4 kebijakan nilai akhir di sisi guru sambil tetap menyimpan `Nilai Awal` dan `Nilai Mentah` secara terpisah. |
| **Siswa membuka tab lain saat ujian dari rumah/lab** | Integritas ujian menurun | Pengacakan urutan soal & opsi PG + pencatatan jumlah perpindahan tab pada laporan nilai guru. |
