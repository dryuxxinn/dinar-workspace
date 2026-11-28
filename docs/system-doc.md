# DinarKR Media Workspace
## System Documentation

**Nama Project:** DinarKR — Media Workspace  
**Nama Workspace:** DinarKR / Creative Operations  
**Versi Dokumentasi:** 1.2 (Implemented Full Operational Suite)  
**Status Project:** Implemented (MVP + Wave 1, Wave 2 & Wave 3)  
**Arsitektur:** Next.js App Router + Vercel + Supabase  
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

**Catatan:** Hak akses teknis masing-masing peran telah ditetapkan pada [security.md](./security.md) dan [database-schema.md](./database-schema.md): Head of Media memiliki akses pengelolaan penuh dan keputusan QC/approval, sedangkan Creative Team hanya mengakses project dan task yang memiliki assignment untuk dirinya (*scoped access*).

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

Struktur detail proyek (`planning`, `active`, `completed`, `archived`) dan mekanisme pengarsipan non-destruktif (`archived_at` melalui `POST /api/projects/{projectId}/archive`) dijabarkan pada [database-schema.md](./database-schema.md) dan [api-documentation.md](./api-documentation.md).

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

Pada MVP, modul kalender menampilkan jadwal langsung dari kolom `start_date`, `due_date`, dan `publish_at` pada tabel `tasks`, sedangkan tabel `calendar_events` terpisah dijadwalkan pada tahap P2/Future.

### 4.5 Approval & Quality Control

Modul Approval & QC digunakan untuk mengelola proses pemeriksaan materi sebelum dinyatakan siap dipublikasikan.

Fungsi utama:

- Menampilkan materi yang membutuhkan review.
- Menampilkan item yang membutuhkan keputusan Head of Media.
- Mencatat hasil pemeriksaan.
- Mendukung tindak lanjut revisi.
- Memantau status QC.

Alur persetujuan ditetapkan satu tahap oleh Head of Media (`in_review` → `revision` dengan `feedback` wajib, atau `in_review` → `approved` dengan `feedback` opsional) dan dicatat atomik pada `task_reviews`, `task_status_history`, serta `activity_logs` sesuai [api-documentation.md](./api-documentation.md).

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

Struktur checklist MVP ditetapkan melalui tabel `task_checklists` (`title`, `is_completed`, `completed_by`, `completed_at`, `position`) pada [database-schema.md](./database-schema.md) dan API checklist pada [api-documentation.md](./api-documentation.md).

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

Modul `Template Brief` (`brief_templates`) ditempatkan pada tahap ekspansi P2/Future; pada MVP, kebutuhan brief diisi langsung pada kolom `description` task dan referensi `task_resources`.

### 4.10 Notifications

Modul Notifikasi dirancang untuk membantu pengguna mengetahui perubahan dan pekerjaan yang membutuhkan perhatian.

Contoh kebutuhan notifikasi:

- Penugasan tugas baru.
- Perubahan deadline.
- Permintaan review.
- Hasil QC.
- Pekerjaan yang mendekati deadline.

Pada MVP, notifikasi menggunakan kanal *in-app notification* (`notifications` + Supabase Realtime) dengan daftar event pemicu pada [user-flow.md](./user-flow.md). Kanal eksternal (email/WhatsApp) ditunda ke tahap P2/Future.

---

## 5. Business Process

### 5.1 Main Production Workflow

Alur konseptual pada wireframe (**Brief → Produksi → QC → Publikasi → Selesai**) dijabarkan menjadi 8 status teknis pada sistem:

**`brief` → `in_production` → `in_review` → (`revision` ↔ `in_review`) → `approved` → `ready_to_publish` → `completed`** *(serta `cancelled` untuk pekerjaan yang dibatalkan oleh Head of Media)*

#### Tahap 1 — Brief (`brief`)

Kebutuhan produksi dibuat oleh Head of Media melalui brief, lalu ditugaskan ke Creative Team (mendukung multi-PIC dengan satu PIC utama melalui `is_primary`).

#### Tahap 2 — Produksi (`in_production`)

Anggota tim yang ditugaskan (atau Head of Media sebagai *override* operasional) memulai produksi dan melaksanakan pekerjaan sesuai brief, prioritas (`low`, `medium`, `high`, `urgent`), checklist, dan deadline.

#### Tahap 3 — QC & Revisi (`in_review` / `revision`)

Materi yang telah diproduksi diserahkan untuk QC (`in_review`) oleh Assigned Creative atau Head of Media. Head of Media melakukan pemeriksaan kualitas dan memilih keputusan:

- **Request Revision** (`revision`): wajib menyertakan feedback; Creative melakukan perbaikan lalu mengajukan ulang (`Resubmit`) langsung kembali ke `in_review`.
- **Approve** (`approved`): catatan feedback bersifat opsional; hanya dapat dilakukan oleh Head of Media.

#### Tahap 4 — Publikasi (`ready_to_publish`)

Materi yang telah berstatus `approved` dijadwalkan dan ditandai siap tayang (`ready_to_publish`) oleh Head of Media.

#### Tahap 5 — Selesai (`completed`)

Setelah proses publikasi dikonfirmasi oleh Head of Media (beserta tautan publikasi bila tersedia), pekerjaan ditandai `completed`.

Detail aturan transisi status, otorisasi, dan eksekusi atomik dijabarkan secara konsisten pada [user-flow.md](./user-flow.md), [database-schema.md](./database-schema.md), [api-documentation.md](./api-documentation.md), dan [security.md](./security.md).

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

| Komponen | Tanggung Jawab | Implementasi yang Ditetapkan |
|---|---|---|
| Web UI | Menampilkan dashboard dan modul workspace | Next.js App Router (TypeScript, Server Components first) |
| Application Layer | Menangani aturan bisnis dan proses sistem | Feature-Based Modular Monolith (`src/features/*/services/`) + Next.js Route Handlers (`/api`) |
| Project Service | Mengelola proyek dan campaign | Feature module `projects` |
| Task Service | Mengelola tugas, PIC (`is_primary`), status, prioritas, dan deadline | Feature modules `tasks` & `workflow` |
| Review / QC Service | Mengelola pemeriksaan, revisi, dan keputusan approval | Feature module `approvals` + PostgreSQL RPC atomik |
| Data Storage & Auth | Menyimpan data workspace, autentikasi, dan RLS | Supabase PostgreSQL + Supabase Auth (SSR cookies) |
| Workspace Sync | Menyediakan pembaruan data antar pengguna | Supabase Realtime + fallback reconnect/polling 30 detik |
| Hosting & CD | Deployment serverless dan preview environment | Vercel (Git-based Continuous Deployment) |

Detail standar arsitektur dan struktur kode dijabarkan pada [code-structure.md](./code-structure.md) dan [deployment.md](./deployment.md).

### 7.3 Workspace Synchronization

Wireframe menyatakan bahwa workspace melakukan sinkronisasi otomatis setiap 30 detik. Pada rancangan teknis, kebutuhan tersebut diimplementasikan dengan pendekatan hybrid:

- **Mekanisme utama:** **Supabase Realtime** untuk pembaruan status task, keputusan QC/approval, dan notifikasi secara *live* (tetap tunduk pada kebijakan RLS).
- **Mekanisme cadangan (*fallback*):** refresh berkala setiap 30 detik serta tombol coba ulang manual apabila koneksi Realtime terganggu.
- Konsistensi data antar pengguna dijaga di server melalui transaksi database / PostgreSQL RPC.
- Status koneksi ditampilkan secara jelas di UI workspace.

---

## 8. Data Management Overview

Rancangan MVP menetapkan **10 tabel inti** di Supabase PostgreSQL:

| Tabel MVP | Fungsi |
|---|---|
| `profiles` | Profil pengguna terhubung ke `auth.users`, menyimpan `role` (`head_of_media`, `creative`) dan `is_active` |
| `projects` | Menyimpan proyek dan campaign (`planning`, `active`, `completed`, `archived`) |
| `tasks` | Menyimpan pekerjaan produksi, jadwal, prioritas, status, dan soft-archive |
| `task_assignments` | Menghubungkan tugas dengan multi-PIC beserta penanda PIC utama (`is_primary`) |
| `task_reviews` | Menyimpan riwayat keputusan QC dan feedback secara *append-only* |
| `task_status_history` | Menyimpan riwayat setiap perpindahan status task secara terstruktur (*append-only*) |
| `task_resources` | Menyimpan tautan referensi/hasil produksi eksternal (Google Drive & external link) |
| `task_checklists` | Menyimpan daftar pemeriksaan per task |
| `activity_logs` | Menyimpan audit trail aktivitas operasional workspace (*append-only*) |
| `notifications` | Menyimpan notifikasi internal aplikasi per pengguna |

Entitas lanjutan seperti `brief_templates`, `calendar_events` terpisah, `task_comments`, dan `storage_files` ditempatkan pada tahap ekspansi berikutnya (P2/Future). Pada MVP, kalender memanfaatkan jadwal langsung dari tabel `tasks` (`start_date`, `due_date`, `publish_at`). Struktur tabel lengkap, relasi, index, dan kebijakan RLS dijabarkan dalam [database-schema.md](./database-schema.md).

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

## 10. Resolved Architectural Decisions & MVP Scope Alignment

Seluruh pertanyaan terbuka dari tahap wireframe telah diselaraskan dengan spesifikasi teknis pada keenam dokumen lainnya:

| Area | Keputusan yang Ditetapkan (MVP) | Referensi Dokumen |
|---|---|---|
| Technology Stack | Next.js App Router (TypeScript), Next.js Route Handlers, Supabase PostgreSQL, Vercel Serverless | [code-structure.md](./code-structure.md) |
| Authentication | Akun internal individual melalui Supabase Auth (SSR cookies); registrasi publik dinonaktifkan | [security.md](./security.md) |
| Authorization | 2 peran (`head_of_media`, `creative`); Creative hanya mengakses project/task yang ditugaskan kepadanya (*scoped*) | [security.md](./security.md) |
| Project & Task Assignment | Multi-PIC pada satu task didukung dengan 1 PIC utama (`is_primary`) | [database-schema.md](./database-schema.md) |
| Task Workflow | 8 status (`brief` → `in_production` → `in_review` ↔ `revision` → `approved` → `ready_to_publish` → `completed`, + `cancelled`); `Submit for QC` & `Resubmit` boleh oleh Assigned Creative maupun Head of Media (*override*) | [api-documentation.md](./api-documentation.md) |
| Approval & Revision | Hanya Head of Media; revisi wajib menyertakan `feedback`; catatan saat *Approve* bersifat opsional; perubahan dicatat atomik di `task_reviews`, `task_status_history`, dan `activity_logs` | [database-schema.md](./database-schema.md) |
| File Management | MVP menyimpan URL referensi eksternal (Google Drive / external link) di `task_resources`; izin file Drive dikelola terpisah | [security.md](./security.md) |
| Publication | Konfirmasi publikasi manual oleh Head of Media (`ready_to_publish` → `completed` + `publication_url` opsional); tanpa auto-post media sosial | [api-documentation.md](./api-documentation.md) |
| Notifications | In-app notification + Supabase Realtime; kanal eksternal (email/WhatsApp) ditunda ke P2 | [user-flow.md](./user-flow.md) |
| Synchronization | Supabase Realtime sebagai jalur utama + fallback refresh 30 detik | [deployment.md](./deployment.md) |
| Deployment | Vercel (Preview & Production) + Supabase Cloud (Dev/Staging/Production terpisah) + Supabase CLI migrations | [deployment.md](./deployment.md) |
| Modul P2 / Future | `brief_templates`, `calendar_events` terpisah, `Timeline` lanjutan, `task_comments`, `storage_files`, notifikasi eksternal | [database-schema.md](./database-schema.md) |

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

Ringkasan status perancangan dan kesiapan implementasi saat ini:

| Komponen | Status | Target Fase |
|---|---|---|
| Dashboard | Wireframe & spesifikasi siap | MVP (P0) |
| Project & Campaign | Wireframe & spesifikasi siap | MVP (P0) |
| Production Board & Tasks | Wireframe & spesifikasi siap | MVP (P0) |
| Approval & QC | Wireframe & spesifikasi siap | MVP (P0) |
| Team & Workload | Wireframe & spesifikasi siap | MVP (P0) |
| Calendar (berbasis jadwal task) | Spesifikasi siap | MVP (P1) |
| Checklist Tim | Spesifikasi siap | MVP (P1) |
| Notifications (In-App + Realtime) | Spesifikasi siap | MVP (P1) |
| Timeline & Template Brief | Konsep wireframe; detail lanjutan ditunda | Future (P2) |
| Backend & Database (10 tabel MVP) | Spesifikasi terselaraskan; belum diimplementasikan | MVP (P0–P1) |
| Authentication, RBAC & RLS | Spesifikasi terselaraskan; belum diimplementasikan | MVP (P0) |
| Deployment Architecture (Vercel + Supabase) | Spesifikasi terselaraskan; belum di-setup | MVP (P0) |

Status di atas menunjukkan kesiapan spesifikasi hasil penyelarasan seluruh dokumentasi; tahap berikutnya adalah inisialisasi repository dan implementasi Phase 1–2.

---

## 13. Conclusion

DinarKR Media Workspace dirancang sebagai sistem koordinasi dan manajemen produksi media yang mengintegrasikan proses brief, produksi, QC, publikasi, dan penyelesaian pekerjaan.

Sistem berfokus pada transparansi progres, pengelolaan deadline, distribusi beban kerja, serta koordinasi antara Head of Media dan anggota tim kreatif.

Dokumentasi ini menjadi dasar untuk pengembangan lebih lanjut, khususnya dalam penentuan arsitektur teknis, database, user flow, API, keamanan, dan deployment.



---

## 14. Pembaruan Implementasi v1.2 (Wave 1, Wave 2 & Wave 3)

Seluruh modul inti dan modul operasional lanjutan kini telah diimplementasikan pada codebase lokal:

| Modul | Route | Status v1.2 |
|---|---|---|
| Ringkasan Dashboard | `/dashboard` | Aktif |
| Proyek & Campaign (termasuk Ubah & Arsip) | `/projects`, `/projects/[projectId]` | Aktif |
| Board Produksi (termasuk Export CSV & Ubah/Arsip Tugas) | `/tasks`, `/tasks/[taskId]` | Aktif |
| Komentar Tugas & Unggah File Langsung (Storage) | `/tasks/[taskId]` | Aktif (butuh migrasi `0015`) |
| Approval & QC | `/approvals` | Aktif (khusus `head_of_media`) |
| Kalender Produksi & Tayang | `/calendar` | Aktif |
| Tim, Beban Kerja & Manajemen Akun Anggota | `/team` | Aktif (kelola akun khusus `head_of_media`) |
| Timeline Produksi & Dependensi | `/timeline` | Aktif (butuh migrasi `0014`) |
| Template Brief & Default Checklist | `/templates` | Aktif (butuh migrasi `0014`) |
| Checklist Tim Terpusat | `/checklists` | Aktif |
| Audit Trail / Riwayat Aktivitas | `/activity` | Aktif |
| Notifikasi In-App + Cron Pengingat H-1 + Email Opsional | `/notifications`, `/settings`, `/api/cron/deadline-reminders` | Aktif |
| Pengaturan Profil, Tema Light/Dark & Preferensi Email | `/settings` | Aktif |
| Logo Brand Opsional | `BrandWordmark` (`NEXT_PUBLIC_BRAND_LOGO_URL`) | Aktif (fallback typographic wordmark) |
