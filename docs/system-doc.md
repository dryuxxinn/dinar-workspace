# DinarKR Media Workspace
## System Documentation

**Nama Project:** DinarKR — Media Workspace  
**Nama Workspace:** DinarKR / Creative Operations  
**Versi Dokumentasi:** 1.0  
**Status Project:** Wireframe / Perancangan Sistem  
**Referensi UI:** https://dinarkr-sgs7-media-hub.mrmedia1441.chatgpt.site/

---

## 1. Project Overview

### 1.1 Deskripsi Project

DinarKR Media Workspace merupakan sistem manajemen operasional tim media yang dirancang untuk mengintegrasikan proses perencanaan, produksi, koordinasi, review, quality control (QC), dan publikasi konten dalam satu workspace.

Sistem ini menyediakan dashboard terpusat untuk memantau progres proyek, distribusi pekerjaan anggota tim, deadline, serta materi yang membutuhkan review atau keputusan dari Head of Media.

Workspace dirancang untuk mendukung kolaborasi tim kreatif melalui pengelolaan brief, tugas produksi, kalender, checklist, template, dan notifikasi.

### 1.2 Latar Belakang

Proses produksi media melibatkan beberapa tahapan dan anggota tim yang memiliki tanggung jawab berbeda.

Tanpa sistem koordinasi terpusat, pengelolaan brief, penugasan pekerjaan, pemantauan progres, dan proses persetujuan berpotensi tersebar di berbagai media komunikasi.

DinarKR Media Workspace dirancang sebagai solusi untuk menyatukan proses tersebut sehingga seluruh anggota tim dapat mengakses informasi pekerjaan, mengetahui prioritas, dan memantau perkembangan produksi.

### 1.3 Tujuan Sistem

1. Menyediakan workspace terpusat untuk operasional tim media.
2. Mempermudah pengelolaan proyek dan campaign.
3. Mengelola brief dan kebutuhan output konten.
4. Memantau progres produksi dan deadline.
5. Mempermudah penugasan pekerjaan kepada anggota tim.
6. Menyediakan proses review dan QC sebelum publikasi.
7. Memantau beban kerja setiap anggota tim.
8. Menyediakan kalender produksi dan publikasi.
9. Menyediakan template brief dan checklist pekerjaan.
10. Meningkatkan koordinasi antara anggota tim dan Head of Media.

---

## 2. Scope of System

### 2.1 In Scope

Berdasarkan wireframe, sistem mencakup:

- Dashboard ringkasan operasional.
- Manajemen proyek dan campaign.
- Manajemen tugas produksi.
- Kalender produksi dan publikasi.
- Approval dan Quality Control.
- Manajemen tim dan beban kerja.
- Timeline pekerjaan.
- Checklist tim.
- Template brief.
- Notifikasi.
- Sinkronisasi workspace.

### 2.2 Out of Scope

Fitur berikut belum terlihat pada wireframe dan belum ditetapkan sebagai bagian dari sistem:

- Integrasi otomatis dengan platform media sosial.
- Penjadwalan publikasi melalui API pihak ketiga.
- Analitik performa konten setelah publikasi.
- Penyimpanan dan pengolahan file media secara khusus.
- Sistem pembayaran atau pengelolaan anggaran.
- Integrasi dengan aplikasi komunikasi eksternal.

Fitur tersebut dapat dipertimbangkan pada tahap pengembangan selanjutnya apabila dibutuhkan.

---

## 3. User Roles

### 3.1 Head of Media

Head of Media merupakan pengguna dengan tanggung jawab koordinasi dan pengambilan keputusan operasional.

Tanggung jawab utama:

- Memantau progres keseluruhan produksi.
- Mengelola proyek dan campaign.
- Menentukan atau mengonfirmasi penugasan.
- Melakukan review dan QC materi.
- Memberikan keputusan terhadap materi yang membutuhkan persetujuan.
- Memantau beban kerja tim.
- Memantau deadline dan pekerjaan yang terlambat.

Wireframe menampilkan DinarKR sebagai Head of Media.

### 3.2 Creative Team

Anggota tim kreatif bertanggung jawab menjalankan tugas produksi yang diberikan.

Tanggung jawab utama:

- Melihat tugas yang ditugaskan.
- Memahami brief dan kebutuhan output.
- Memperbarui progres pekerjaan.
- Mengikuti timeline dan checklist.
- Menyerahkan materi untuk proses review/QC.
- Menindaklanjuti revisi apabila diperlukan.

Wireframe menampilkan lima anggota tim kreatif:

| Inisial | Nama |
|---|---|
| HA | Hans |
| AL | Alel |
| SA | Salas |
| SW | Salwa |
| AR | Ara |

Daftar anggota dan peran ditampilkan sebagai informasi yang telah diverifikasi oleh Head of Media.

**Catatan:** Hak akses teknis masing-masing peran masih perlu ditentukan pada tahap desain autentikasi dan otorisasi.

---

## 4. System Modules

### 4.1 Dashboard / Ringkasan

Dashboard merupakan halaman utama workspace yang menampilkan ringkasan operasional tim.

Informasi yang ditampilkan:

- Progres keseluruhan produksi.
- Jumlah tugas yang sedang berjalan.
- Jumlah item yang membutuhkan review atau keputusan.
- Jumlah tugas yang melewati deadline.
- Proyek yang sedang bergerak.
- Ringkasan tim kreatif dan beban kerja.
- Deadline berikutnya.
- Daftar tugas produksi.

Dashboard menyediakan akses cepat menuju board produksi dan kalender.

### 4.2 Project & Campaign Management

Modul ini digunakan untuk mengelola proyek dan campaign yang menjadi dasar kegiatan produksi.

Fungsi utama:

- Membuat dan mengelola proyek.
- Mengelompokkan tugas berdasarkan proyek.
- Memantau progres proyek.
- Menampilkan daftar proyek yang sedang berjalan.
- Menghubungkan tugas produksi dengan proyek terkait.

Struktur detail proyek, atribut campaign, dan mekanisme pengarsipan masih perlu ditentukan.

### 4.3 Production Board

Production Board digunakan untuk memantau pekerjaan berdasarkan status produksi.

Informasi tugas yang ditampilkan pada wireframe mencakup:

| Field | Deskripsi |
|---|---|
| Output / Kebutuhan | Materi atau hasil yang harus diproduksi |
| PIC | Anggota tim yang bertanggung jawab |
| Status | Status pekerjaan |
| Prioritas | Tingkat urgensi pekerjaan |
| Produksi / Tayang | Informasi jadwal produksi atau publikasi |
| QC | Status pemeriksaan kualitas |

Board menyediakan fungsi penambahan tugas dan akses menuju detail pekerjaan.

### 4.4 Calendar

Modul kalender digunakan untuk memantau jadwal produksi dan publikasi.

Fungsi yang direncanakan:

- Menampilkan jadwal produksi.
- Menampilkan deadline pekerjaan.
- Menampilkan target publikasi.
- Mempermudah identifikasi pekerjaan terdekat.
- Menghubungkan jadwal dengan detail tugas.

Tampilan kalender dan mekanisme pengelolaan jadwal perlu dikonfirmasi pada tahap pengembangan.

### 4.5 Approval & Quality Control

Modul Approval & QC digunakan untuk mengelola proses pemeriksaan materi sebelum dinyatakan siap dipublikasikan.

Fungsi utama:

- Menampilkan materi yang membutuhkan review.
- Menampilkan item yang membutuhkan keputusan Head of Media.
- Mencatat hasil pemeriksaan.
- Mendukung tindak lanjut revisi.
- Memantau status QC.

Detail alur persetujuan, jumlah tahap approval, dan mekanisme revisi masih perlu ditentukan.

### 4.6 Team & Workload

Modul ini digunakan untuk melihat anggota tim dan distribusi pekerjaan.

Fungsi utama:

- Menampilkan daftar anggota tim.
- Menampilkan jumlah tugas aktif.
- Memantau beban kerja.
- Membantu proses penugasan melalui detail tugas.

Wireframe menampilkan jumlah tugas aktif pada masing-masing anggota.

### 4.7 Timeline

Modul Timeline digunakan untuk melihat urutan pekerjaan dan perkembangan produksi berdasarkan waktu.

Tujuan:

- Memantau jadwal pekerjaan.
- Mengidentifikasi potensi keterlambatan.
- Mengetahui hubungan jadwal antarpekerjaan.

Detail tampilan dan dependensi antarpekerjaan masih perlu dirancang.

### 4.8 Checklist Tim

Modul Checklist Tim digunakan untuk membantu anggota tim mengikuti langkah-langkah pekerjaan yang telah ditentukan.

Checklist dapat digunakan sebagai panduan pelaksanaan tugas dan pemeriksaan kelengkapan pekerjaan.

Struktur checklist, template, dan aturan penyelesaiannya masih perlu ditentukan.

### 4.9 Template Brief

Modul Template Brief menyediakan format standar untuk menyampaikan kebutuhan produksi.

Informasi yang dapat direncanakan dalam template meliputi:

- Nama proyek atau campaign.
- Tujuan produksi.
- Deskripsi kebutuhan output.
- PIC.
- Deadline.
- Prioritas.
- Referensi dan catatan tambahan.

Daftar field tersebut merupakan rancangan awal dan perlu dikonfirmasi dengan kebutuhan tim.

### 4.10 Notifications

Modul Notifikasi dirancang untuk membantu pengguna mengetahui perubahan dan pekerjaan yang membutuhkan perhatian.

Contoh kebutuhan notifikasi:

- Penugasan tugas baru.
- Perubahan deadline.
- Permintaan review.
- Hasil QC.
- Pekerjaan yang mendekati deadline.

Jenis notifikasi, kanal pengiriman, dan aturan pemicunya belum ditetapkan.

---

## 5. Business Process

### 5.1 Main Production Workflow

Alur utama sistem berdasarkan identitas proses pada wireframe:

**Brief → Produksi → QC → Publikasi → Selesai**

#### Tahap 1 — Brief

Kebutuhan produksi dibuat dan dijelaskan melalui brief.

Informasi brief digunakan sebagai dasar pembuatan tugas dan penentuan kebutuhan output.

#### Tahap 2 — Produksi

Tugas diberikan kepada anggota tim yang bertanggung jawab.

Anggota tim melaksanakan pekerjaan sesuai brief, prioritas, dan deadline.

#### Tahap 3 — QC

Materi yang telah diproduksi masuk ke proses pemeriksaan kualitas.

Apabila materi membutuhkan revisi, pekerjaan perlu ditindaklanjuti sebelum dapat melanjutkan proses.

#### Tahap 4 — Publikasi

Materi yang telah memenuhi kebutuhan produksi dan proses QC dapat dilanjutkan ke tahap publikasi.

#### Tahap 5 — Selesai

Pekerjaan ditandai selesai setelah proses yang ditentukan telah terpenuhi.

**Catatan:** Alur ini merupakan alur konseptual. Detail transisi status, aturan revisi, dan persetujuan akhir belum dikonfirmasi.

---

## 6. Dashboard Indicators

Dashboard menggunakan beberapa indikator untuk membantu pemantauan operasional.

| Indikator | Fungsi |
|---|---|
| Progres Keseluruhan | Menampilkan persentase penyelesaian pekerjaan |
| Dalam Produksi | Menampilkan jumlah tugas yang sedang berjalan |
| Perlu Review / Keputusan | Menampilkan item yang membutuhkan perhatian Head of Media |
| Melewati Deadline | Menampilkan tugas yang belum selesai dan melewati tenggat |
| Proyek yang Bergerak | Menampilkan proyek yang sedang berjalan |
| Tim Kreatif | Menampilkan anggota tim dan jumlah tugas aktif |
| Deadline Berikutnya | Menampilkan pekerjaan dengan jadwal terdekat |

Pada saat wireframe diakses, indikator menampilkan nilai 0 karena belum terdapat data tugas pada tampilan tersebut.

---

## 7. System Architecture

### 7.1 Logical Architecture

Arsitektur konseptual sistem terdiri dari beberapa komponen utama:

```text
                    USER
                     |
          +----------+----------+
          |                     |
    Head of Media          Creative Team
          |                     |
          +----------+----------+
                     |
                 Web UI
                     |
              Application Layer
                     |
          +----------+----------+
          |          |          |
       Project      Task       Review
       Service     Service     / QC
          |          |          |
          +----------+----------+
                     |
                Data Storage
                     |
          Workspace Data & History
```

### 7.2 Architecture Components

| Komponen | Tanggung Jawab |
|---|---|
| Web UI | Menampilkan dashboard dan modul workspace |
| Application Layer | Menangani aturan bisnis dan proses sistem |
| Project Service | Mengelola proyek dan campaign |
| Task Service | Mengelola tugas, PIC, status, prioritas, dan deadline |
| Review / QC Service | Mengelola pemeriksaan dan keputusan |
| Data Storage | Menyimpan data workspace |
| Workspace Sync | Menyediakan pembaruan data antar pengguna |

**Catatan:** Diagram di atas merupakan logical architecture, bukan gambaran implementasi aktual. Framework frontend, backend, database, dan mekanisme sinkronisasi belum dapat dipastikan dari wireframe.

### 7.3 Workspace Synchronization

Wireframe menyatakan bahwa workspace melakukan sinkronisasi otomatis setiap 30 detik.

Perilaku yang perlu diperhatikan:

- Pembaruan data perlu tersedia bagi pengguna workspace.
- Perubahan data harus tetap konsisten antar pengguna.
- Status koneksi perlu ditampilkan.
- Pengguna perlu dapat mencoba kembali ketika koneksi gagal.

Metode sinkronisasi aktual, seperti polling, WebSocket, atau mekanisme lain, belum diketahui.

---

## 8. Data Management Overview

Data utama yang diperkirakan dibutuhkan oleh sistem:

| Entity | Fungsi |
|---|---|
| Users | Menyimpan informasi pengguna |
| Roles | Menyimpan peran dan hak akses |
| Projects | Menyimpan proyek dan campaign |
| Tasks | Menyimpan pekerjaan produksi |
| Task Assignments | Menghubungkan tugas dengan PIC |
| Reviews | Menyimpan proses pemeriksaan materi |
| Approvals | Menyimpan keputusan persetujuan |
| Calendar Events | Menyimpan jadwal produksi dan publikasi |
| Checklists | Menyimpan daftar pemeriksaan |
| Brief Templates | Menyimpan template brief |
| Notifications | Menyimpan informasi notifikasi |

Daftar ini merupakan identifikasi awal untuk kebutuhan database. Struktur tabel, relasi, dan field akan dijabarkan lebih lanjut dalam `database-schema.md`.

---

## 9. Security Considerations

Karena workspace ditampilkan sebagai akses privat, sistem perlu mempertimbangkan:

1. Autentikasi pengguna.
2. Pembatasan akses berdasarkan peran.
3. Validasi hak akses pada setiap operasi data.
4. Perlindungan informasi proyek dan tugas internal.
5. Pengelolaan sesi pengguna.
6. Pencatatan aktivitas penting.
7. Validasi input dan pencegahan akses tidak sah.
8. Pengamanan koneksi dan konfigurasi deployment.

Detail implementasi keamanan akan dibahas dalam `security.md`.

---

## 10. Technical Constraints & Open Questions

Hal-hal berikut perlu dikonfirmasi sebelum implementasi:

| Area | Pertanyaan |
|---|---|
| Technology Stack | Framework frontend, backend, dan database apa yang digunakan? |
| Authentication | Apakah login menggunakan akun internal atau layanan pihak ketiga? |
| Authorization | Apakah terdapat peran selain Head of Media dan Creative Team? |
| Project Management | Bagaimana struktur proyek dan campaign? |
| Task Workflow | Apa saja status pekerjaan dan aturan perpindahannya? |
| Approval | Siapa yang dapat memberikan persetujuan akhir? |
| Revision | Bagaimana proses revisi dan pengembalian tugas? |
| File Management | Apakah sistem menyimpan file hasil produksi? |
| Notifications | Notifikasi ditampilkan di aplikasi atau dikirim melalui kanal eksternal? |
| Synchronization | Bagaimana implementasi sinkronisasi otomatis setiap 30 detik? |
| Deployment | Di mana aplikasi akan di-host dan bagaimana lingkungan produksinya? |

---

## 11. Development Roadmap

### Phase 1 — Requirement & System Design

- Validasi kebutuhan dari wireframe.
- Menentukan peran dan hak akses.
- Menentukan alur produksi.
- Menentukan struktur data.
- Menentukan teknologi yang digunakan.

### Phase 2 — Core Workspace

- Implementasi autentikasi.
- Implementasi dashboard.
- Implementasi proyek dan campaign.
- Implementasi tugas dan penugasan.
- Implementasi status dan prioritas.

### Phase 3 — Production Workflow

- Implementasi kalender.
- Implementasi timeline.
- Implementasi approval dan QC.
- Implementasi checklist.
- Implementasi template brief.

### Phase 4 — Collaboration

- Implementasi sinkronisasi workspace.
- Implementasi notifikasi.
- Implementasi monitoring beban kerja.
- Implementasi riwayat aktivitas.

### Phase 5 — Testing & Deployment

- Functional testing.
- Permission testing.
- Integration testing.
- Security testing.
- Deployment ke lingkungan staging.
- UAT bersama tim media.
- Deployment ke lingkungan produksi.

---

## 12. Current Project Status

Berdasarkan wireframe yang tersedia:

| Komponen | Status |
|---|---|
| Dashboard | Tersedia sebagai wireframe |
| Project & Campaign | Tersedia sebagai navigasi/modul |
| Production Board | Tersedia sebagai wireframe |
| Calendar | Tersedia sebagai navigasi/modul |
| Approval & QC | Tersedia sebagai navigasi/modul |
| Team & Workload | Tersedia sebagai wireframe |
| Timeline | Tersedia sebagai navigasi/modul |
| Checklist Tim | Tersedia sebagai navigasi/modul |
| Template Brief | Tersedia sebagai navigasi/modul |
| Notifications | Tersedia sebagai navigasi/modul |
| Backend & Database | Belum terverifikasi |
| Authentication & Authorization | Belum terverifikasi |
| Deployment Architecture | Belum terverifikasi |

Status di atas menunjukkan ketersediaan pada wireframe, bukan konfirmasi implementasi sistem.

---

## 13. Conclusion

DinarKR Media Workspace dirancang sebagai sistem koordinasi dan manajemen produksi media yang mengintegrasikan proses brief, produksi, QC, publikasi, dan penyelesaian pekerjaan.

Sistem berfokus pada transparansi progres, pengelolaan deadline, distribusi beban kerja, serta koordinasi antara Head of Media dan anggota tim kreatif.

Dokumentasi ini menjadi dasar untuk pengembangan lebih lanjut, khususnya dalam penentuan arsitektur teknis, database, user flow, API, keamanan, dan deployment.

