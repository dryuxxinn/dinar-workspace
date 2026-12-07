# DinarKR Media Workspace
# Database Schema Documentation

**Project:** DinarKR Media Workspace  
**Document:** Database Schema  
**Version:** 1.2 (15 Tables + 15 SQL Migrations)  
**Database Engine:** PostgreSQL  
**Database Platform:** Supabase  
**Status:** Implemented Schema  
**Architecture:** Serverless (Next.js App Router + Vercel + Supabase)

---

## 1. Overview

Dokumen ini menjelaskan rancangan struktur database untuk DinarKR Media Workspace.

Database dirancang untuk mendukung kebutuhan operasional internal tim media, meliputi:

- Manajemen pengguna dan role.
- Manajemen project dan campaign.
- Manajemen task produksi.
- Penugasan anggota tim.
- Workflow produksi.
- Review, Quality Control, dan approval.
- Revisi pekerjaan.
- Referensi file eksternal seperti Google Drive.
- Kalender produksi dan publikasi.
- Activity history.

Database menggunakan PostgreSQL yang dikelola melalui Supabase.

### 1.1 Database Design Principles

Prinsip yang digunakan dalam perancangan database:

1. Relational database dengan struktur yang terorganisasi.
2. Menggunakan UUID sebagai primary key.
3. Menggunakan foreign key untuk menjaga integritas relasi.
4. Menggunakan timestamp untuk mencatat waktu perubahan data.
5. Menggunakan role-based access control.
6. Menggunakan Row Level Security (RLS) untuk membatasi akses.
7. Menggunakan migration SQL untuk pengelolaan perubahan database.
8. Menyimpan riwayat aktivitas dan keputusan approval.

---

## 2. Database Architecture

Database menggunakan PostgreSQL dengan Supabase sebagai platform backend.

### 2.1 Logical Database Structure

```text
auth.users
    |
    v
profiles
    |
    +-------------------+-------------------+
    |                   |                   |
    v                   v                   v
projects          activity_logs       notifications
    |
    v
tasks
    |
    +-------------------+-------------------+-------------------+-------------------+
    |                   |                   |                   |                   |
    v                   v                   v                   v                   v
task_assignments   task_reviews    task_status_history   task_resources     task_checklists
    |
    v
profiles
```

### 2.2 Database Modules

| Module | Responsibility |
|---|---|
| User Management | Pengguna dan role |
| Project Management | Project dan campaign |
| Task Management | Pekerjaan produksi |
| Assignment | Penugasan anggota tim |
| Review & Approval | QC, revisi, dan approval |
| Resource Management | Link Google Drive dan referensi |
| Activity Tracking | Riwayat aktivitas |
| Calendar | Jadwal produksi dan publikasi |

---

## 3. Database Tables

Rancangan MVP menggunakan **10 tabel inti** berikut.

### 3.1 profiles

Menyimpan informasi profil pengguna yang terhubung dengan Supabase Auth.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK, FK | Referensi auth.users |
| full_name | VARCHAR(150) | NOT NULL | Nama lengkap |
| email | VARCHAR(255) | NOT NULL | Email pengguna |
| avatar_url | TEXT | NULL | URL foto profil |
| role | VARCHAR(30) | NOT NULL | Role pengguna |
| is_active | BOOLEAN | DEFAULT TRUE | Status akun |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu pembuatan |
| updated_at | TIMESTAMPTZ | NOT NULL | Waktu perubahan |

Role yang tersedia:

- `head_of_media`
- `creative`

Relasi:
- Satu profil merepresentasikan satu akun Supabase Auth.
- Satu pengguna dapat menjadi PIC pada banyak task.
- Satu pengguna dapat memiliki banyak catatan aktivitas.

Catatan:
Akun Head of Media akan ditetapkan melalui proses administrasi, bukan melalui pilihan role bebas pada halaman registrasi.

### 3.2 projects

Menyimpan informasi project dan campaign.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID project |
| name | VARCHAR(200) | NOT NULL | Nama project |
| description | TEXT | NULL | Deskripsi |
| status | VARCHAR(30) | NOT NULL | Status project |
| start_date | DATE | NULL | Tanggal mulai |
| end_date | DATE | NULL | Target selesai |
| created_by | UUID | FK | Pembuat project |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu pembuatan |
| updated_at | TIMESTAMPTZ | NOT NULL | Waktu perubahan |
| archived_at | TIMESTAMPTZ | NULL | Waktu pengarsipan |

Project status:

- `planning`
- `active`
- `completed`
- `archived`

Relasi:
- Satu project dapat memiliki banyak task.
- Satu project dibuat oleh satu pengguna.

### 3.3 tasks

Tabel utama yang menyimpan seluruh pekerjaan produksi.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID task |
| project_id | UUID | FK | Project terkait |
| title | VARCHAR(200) | NOT NULL | Nama pekerjaan |
| description | TEXT | NULL | Detail pekerjaan |
| status | VARCHAR(40) | NOT NULL | Status produksi (default `brief`) |
| priority | VARCHAR(20) | NOT NULL | Prioritas |
| start_date | DATE | NULL | Tanggal mulai |
| due_date | TIMESTAMPTZ | NULL | Deadline |
| publish_at | TIMESTAMPTZ | NULL | Target publikasi |
| publication_url | TEXT | NULL | URL hasil publikasi (opsional saat selesai) |
| created_by | UUID | FK | Pembuat task |
| completed_at | TIMESTAMPTZ | NULL | Waktu penyelesaian |
| archived_at | TIMESTAMPTZ | NULL | Waktu soft-delete / arsip |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu pembuatan |
| updated_at | TIMESTAMPTZ | NOT NULL | Waktu perubahan |

Task status:

- `brief`
- `in_production`
- `in_review`
- `revision`
- `approved`
- `ready_to_publish`
- `completed`
- `cancelled`

Priority:

- `low`
- `medium`
- `high`
- `urgent`

Relasi:
- Satu project dapat memiliki banyak task.
- Satu task dapat memiliki beberapa anggota yang ditugaskan (`task_assignments`).
- Satu task dapat memiliki banyak review (`task_reviews`).
- Satu task memiliki riwayat perpindahan status (`task_status_history`).
- Satu task dapat memiliki banyak resource (`task_resources`) dan checklist (`task_checklists`).
- Satu task dapat memiliki banyak activity logs.

### 3.4 task_assignments

Menghubungkan task dengan anggota tim yang bertanggung jawab (mendukung multi-PIC dengan 1 PIC utama).

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID assignment |
| task_id | UUID | FK | Task terkait |
| user_id | UUID | FK | Anggota tim |
| is_primary | BOOLEAN | NOT NULL, DEFAULT FALSE | Penanda PIC utama |
| assigned_by | UUID | FK | Pemberi tugas |
| assigned_at | TIMESTAMPTZ | NOT NULL | Waktu penugasan |

Constraint:

- Kombinasi `task_id` dan `user_id` harus unik (`UNIQUE (task_id, user_id)`).
- Maksimal satu PIC utama per task menggunakan *partial unique index*: `UNIQUE (task_id) WHERE is_primary = TRUE`.
- Pengguna dengan role Head of Media tidak ditugaskan sebagai Creative PIC melalui mekanisme assignment ini.
- Perubahan assignment dan PIC utama harus dicatat pada `activity_logs`.

### 3.5 task_reviews

Menyimpan riwayat pemeriksaan dan keputusan Head of Media.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID review |
| task_id | UUID | FK | Task terkait |
| reviewer_id | UUID | FK | Head of Media |
| decision | VARCHAR(30) | NOT NULL | Hasil pemeriksaan |
| feedback | TEXT | NULL | Catatan review (wajib jika revisi, opsional jika approve) |
| reviewed_at | TIMESTAMPTZ | NOT NULL | Waktu pemeriksaan |

Decision:

- `revision_requested`
- `approved`

Aturan:
- Review hanya dapat dilakukan oleh Head of Media.
- Keputusan `revision_requested` **wajib** menyertakan `feedback` dan mengembalikan task ke status `revision`.
- Keputusan `approved` menjadikan `feedback` bersifat **opsional** dan mengubah task menjadi `approved`.
- Setiap proses review menghasilkan record baru (*append-only*) dan tidak boleh menimpa record review sebelumnya.

Dengan demikian, riwayat QC dapat ditelusuri dari review pertama hingga approval terakhir.

### 3.6 task_status_history

Menyimpan riwayat setiap perpindahan status task secara terstruktur (*append-only*).

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID riwayat status |
| task_id | UUID | FK | Task terkait |
| from_status | VARCHAR(40) | NULL | Status sebelumnya (`NULL` saat task dibuat) |
| to_status | VARCHAR(40) | NOT NULL | Status baru |
| changed_by | UUID | FK | Pengguna yang menjalankan transisi |
| note | TEXT | NULL | Catatan transisi atau alasan pembatalan |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu perubahan status |

Aturan:
- Diisi secara atomik di dalam transaksi database / PostgreSQL RPC setiap kali task dibuat atau berubah status.
- Bersifat *append-only*; pengguna biasa tidak boleh mengubah atau menghapus riwayat status.

### 3.7 task_resources

Menyimpan referensi dokumen, file, dan aset produksi.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID resource |
| task_id | UUID | FK | Task terkait |
| name | VARCHAR(200) | NOT NULL | Nama resource |
| url | TEXT | NOT NULL | URL referensi |
| resource_type | VARCHAR(30) | NOT NULL | Jenis resource |
| added_by | UUID | FK | Pengunggah referensi |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu penambahan |

Resource type:

- `google_drive`
- `external_link`
- `reference`

Catatan:
Pada MVP, sistem hanya menyimpan URL dan informasi referensi. File tidak disimpan langsung di Supabase Storage.

### 3.8 activity_logs

Menyimpan riwayat aktivitas penting pengguna.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID log |
| user_id | UUID | FK, NULL | Pengguna yang melakukan aksi |
| entity_type | VARCHAR(50) | NOT NULL | Jenis objek |
| entity_id | UUID | NOT NULL | ID objek |
| action | VARCHAR(100) | NOT NULL | Jenis aktivitas |
| details | JSONB | NULL | Detail perubahan |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu aktivitas |

Contoh aktivitas:

- `project_created`
- `task_created`
- `task_assigned`
- `status_changed`
- `review_submitted`
- `revision_requested`
- `approval_granted`
- `task_cancelled`
- `resource_added`

Activity logs digunakan untuk audit dan pemantauan perubahan pekerjaan.

Catatan:
Penulisan log untuk operasi sensitif sebaiknya dilakukan melalui server-side transaction atau database function agar tidak mudah dimanipulasi pengguna.

### 3.9 task_checklists

Menyimpan checklist pekerjaan yang berkaitan dengan task.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID checklist |
| task_id | UUID | FK | Task terkait |
| title | VARCHAR(200) | NOT NULL | Nama checklist |
| is_completed | BOOLEAN | DEFAULT FALSE | Status checklist |
| completed_by | UUID | FK, NULL | Pengguna yang menyelesaikan |
| completed_at | TIMESTAMPTZ | NULL | Waktu penyelesaian |
| position | INTEGER | DEFAULT 0 | Urutan checklist |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu pembuatan |

Checklist digunakan untuk memastikan kebutuhan produksi telah dipenuhi.

### 3.10 notifications

Menyimpan notifikasi internal aplikasi.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID notifikasi |
| user_id | UUID | FK | Penerima |
| title | VARCHAR(200) | NOT NULL | Judul |
| message | TEXT | NOT NULL | Isi notifikasi |
| type | VARCHAR(50) | NOT NULL | Jenis notifikasi |
| reference_type | VARCHAR(50) | NULL | Jenis objek terkait |
| reference_id | UUID | NULL | ID objek terkait |
| is_read | BOOLEAN | DEFAULT FALSE | Status baca |
| created_at | TIMESTAMPTZ | NOT NULL | Waktu pembuatan |

Contoh notifikasi:

- Task baru ditugaskan.
- Deadline mendekat.
- Task dikembalikan untuk revisi.
- Materi telah disetujui.
- Perubahan jadwal produksi.

---

## 4. Entity Relationship

### 4.1 Main ERD

```mermaid
erDiagram
    PROFILES ||--o{ PROJECTS : creates
    PROFILES ||--o{ TASKS : creates
    PROFILES ||--o{ TASK_ASSIGNMENTS : assigned
    PROFILES ||--o{ TASK_REVIEWS : reviews
    PROFILES ||--o{ TASK_STATUS_HISTORY : changes
    PROFILES ||--o{ TASK_RESOURCES : adds
    PROFILES ||--o{ NOTIFICATIONS : receives

    PROJECTS ||--o{ TASKS : contains

    TASKS ||--o{ TASK_ASSIGNMENTS : has
    TASKS ||--o{ TASK_REVIEWS : undergoes
    TASKS ||--o{ TASK_STATUS_HISTORY : tracks
    TASKS ||--o{ TASK_RESOURCES : contains
    TASKS ||--o{ TASK_CHECKLISTS : contains

    PROFILES ||--o{ ACTIVITY_LOGS : performs
```

### 4.2 Relationship Explanation

| Relationship | Cardinality |
|---|---|
| Profiles → Projects | One to Many |
| Profiles → Tasks | One to Many |
| Projects → Tasks | One to Many |
| Tasks → Assignments | One to Many |
| Profiles → Assignments | One to Many |
| Tasks → Reviews | One to Many |
| Tasks → Status History | One to Many |
| Tasks → Resources | One to Many |
| Tasks → Checklists | One to Many |
| Profiles → Notifications | One to Many |
| Profiles → Activity Logs | One to Many |

---

## 5. Task Workflow & Database Status

### 5.1 Workflow

```mermaid
flowchart TD
    A[Brief] --> B[In Production]
    B --> C[In Review / QC]
    C -->|Revision Requested| D[Revision]
    D -->|Resubmit| C
    C -->|Approved| E[Approved]
    E --> F[Ready to Publish]
    F --> G[Completed]
```

*Catatan: Task yang belum berstatus `completed` dapat dibatalkan (`cancelled`) oleh Head of Media.*

### 5.2 Status Rules

| Current Status | Action | Next Status | Authorized Role | Notes |
|---|---|---|---|---|
| `brief` | Start production | `in_production` | Assigned Creative / Head of Media | — |
| `in_production` | Submit for QC | `in_review` | Assigned Creative / Head of Media | Head sebagai *override* operasional |
| `in_review` | Request revision | `revision` | Head of Media | `feedback` wajib diisi |
| `revision` | Resubmit | `in_review` | Assigned Creative / Head of Media | Head sebagai *override* operasional |
| `in_review` | Approve | `approved` | Head of Media | `feedback` bersifat opsional |
| `approved` | Mark ready to publish | `ready_to_publish` | Head of Media | — |
| `ready_to_publish` | Complete | `completed` | Head of Media | Mengisi `completed_at` & opsional `publication_url` |
| Non-`completed` | Cancel task | `cancelled` | Head of Media | Catatan alasan opsional |

Status transition harus divalidasi di backend dan dieksekusi secara atomik melalui PostgreSQL RPC/transaksi agar pembaruan `tasks`, `task_status_history`, `task_reviews` (jika ada), `activity_logs`, dan `notifications` selalu konsisten. Pengguna tidak boleh mengubah status secara langsung tanpa melalui alur resmi.

---

## 6. Authentication & Authorization

### 6.1 Authentication

Authentication menggunakan Supabase Auth.

Setiap pengguna memiliki akun sendiri dan identitas pengguna terhubung dengan tabel `profiles`.

Proses login:

1. Pengguna memasukkan email dan password.
2. Supabase Auth melakukan autentikasi.
3. Session dibuat.
4. Aplikasi mengambil profil pengguna.
5. Role pengguna digunakan untuk menentukan akses workspace.

### 6.2 Role-Based Access Control

Matriks hak akses yang ditetapkan untuk MVP:

| Permission | Head of Media | Creative |
|---|---|---|
| Login | Yes | Yes |
| View Dashboard | Full | Scoped (assigned tasks & projects) |
| View Projects | Full | Scoped (hanya project dengan task assignment) |
| Create / Edit / Archive Project | Yes | No |
| Create / Archive Task | Yes | No |
| Assign Members & Set `is_primary` | Yes | No |
| View Assigned Tasks | Yes | Yes |
| Update Production Progress / Resources / Checklists | Yes | Assigned tasks |
| Start Production (`brief` → `in_production`) | Yes | Assigned tasks |
| Submit for QC (`in_production` → `in_review`) | Yes (override) | Assigned tasks |
| Resubmit Revision (`revision` → `in_review`) | Yes (override) | Assigned tasks |
| View Approval Queue (`/api/approvals`) | Yes | No |
| Review / QC & Request Revision | Yes | No |
| Approve Task | Yes | No |
| Mark Ready to Publish / Complete / Cancel Task | Yes | No |
| View Activity History | Full | Scoped |
| Manage Team & Accounts | Yes | No |

### 6.3 Row Level Security

RLS wajib diaktifkan pada seluruh 10 tabel MVP yang dapat diakses melalui Supabase API.

Aturan utama:

- Pengguna hanya dapat membaca profil sesuai kebijakan akses yang ditentukan dan tidak boleh mengubah `role` miliknya sendiri.
- Head of Media memiliki akses pengelolaan penuh terhadap `projects`, `tasks`, dan `task_assignments`.
- Creative hanya dapat membaca `projects` yang memiliki minimal satu `task` di mana pengguna terdaftar pada `task_assignments` (*scoped project visibility*).
- Creative hanya dapat membaca dan memperbarui `tasks` (kolom non-workflow yang diizinkan), `task_resources`, dan `task_checklists` untuk task yang ditugaskan kepadanya.
- Creative tidak dapat membuat record pada `task_reviews` (hanya membaca riwayat review pada task yang ditugaskan kepadanya).
- `task_status_history` dan `activity_logs` bersifat *append-only* (diisi melalui PostgreSQL RPC / server terproteksi); pengguna biasa tidak boleh mengubah atau menghapus record.
- `notifications` hanya dapat dibaca dan ditandai terbaca oleh penerimanya (`user_id = auth.uid()`).

Validasi role juga harus dilakukan di server. RLS menjadi lapisan perlindungan tambahan, bukan pengganti validasi aplikasi.

---

## 7. Indexing & Performance

Untuk menjaga performa query, beberapa kolom perlu diberikan index.

| Table | Column | Purpose |
|---|---|---|
| `profiles` | `email` (unique) | Pencarian & keunikan pengguna |
| `projects` | `status` | Filter project |
| `projects` | `created_at` | Pengurutan project |
| `tasks` | `project_id` | Filter berdasarkan project |
| `tasks` | `status` | Filter status produksi |
| `tasks` | `due_date` | Pemantauan deadline |
| `tasks` | `priority` | Filter prioritas |
| `tasks` | `archived_at` | Filter task aktif vs arsip |
| `task_assignments` | `user_id` | Pencarian tugas anggota & RLS project scope |
| `task_assignments` | `task_id` | Pencarian anggota pada task |
| `task_assignments` | `(task_id) WHERE is_primary = TRUE` | Menjamin maksimal 1 PIC utama per task |
| `task_reviews` | `task_id, reviewed_at` | Riwayat review terurut |
| `task_status_history` | `task_id, created_at` | Riwayat perpindahan status terurut |
| `activity_logs` | `entity_id, entity_type` | Pencarian riwayat aktivitas |
| `notifications` | `user_id, is_read` | Pengambilan notifikasi |

Index harus disesuaikan kembali berdasarkan query aktual setelah aplikasi digunakan.

---

## 8. Data Integrity & Constraints

Ketentuan integritas data:

1. Seluruh primary key menggunakan UUID.
2. Foreign key harus memiliki relasi yang valid.
3. Email pengguna harus unik.
4. Task harus terhubung dengan project.
5. Assignment tidak boleh menduplikasi anggota pada task yang sama.
6. Deadline tidak boleh lebih awal daripada tanggal mulai apabila keduanya diisi.
7. Setiap review harus memiliki reviewer yang valid.
8. Keputusan approval hanya boleh dibuat oleh Head of Media.
9. Penghapusan project tidak boleh menghilangkan riwayat produksi secara tidak sengaja.
10. Perubahan status harus mengikuti workflow yang telah ditentukan.

Untuk data operasional penting, gunakan soft delete atau archive daripada penghapusan permanen.

---

## 9. Database Migration Strategy

Seluruh perubahan database dikelola menggunakan Supabase CLI.

Struktur folder:

```text
supabase/
├── config.toml
├── migrations/
│   ├── 20261128000100_create_profiles.sql
│   ├── 20261128000200_create_projects.sql
│   ├── 20261128000300_create_tasks.sql
│   ├── 20261128000400_create_task_assignments.sql
│   ├── 20261128000500_create_task_reviews.sql
│   ├── 20261128000600_create_task_status_history.sql
│   ├── 20261128000700_create_task_resources.sql
│   ├── 20261128000800_create_task_checklists.sql
│   ├── 20261128000900_create_activity_logs.sql
│   ├── 20261128001000_create_notifications.sql
│   ├── 20261128001100_rls_policies.sql
│   └── 20261128001200_workflow_rpc_functions.sql
│
└── seed.sql
```

Migration digunakan untuk:

- Membuat tabel.
- Menentukan relasi.
- Membuat index.
- Mengatur constraints.
- Mengaktifkan RLS.
- Membuat policies.
- Membuat database functions.

Perubahan schema harus melalui migration yang tersimpan di Git. Hindari mengubah database production secara manual tanpa migration yang tercatat.

---

## 10. Backup & Recovery

Database menggunakan layanan backup Supabase sesuai kemampuan dan paket yang dipilih.

Strategi yang direkomendasikan:

- Mengaktifkan backup database.
- Menyimpan migration di repository.
- Melakukan pengujian restore secara berkala.
- Memisahkan database staging dan production.
- Membatasi akses database production.
- Menentukan prosedur recovery jika terjadi kesalahan data.

Perlu diperhatikan bahwa backup database tidak otomatis berarti seluruh file eksternal Google Drive juga terlindungi oleh backup Supabase.

---

## 11. Future Database Expansion

Struktur 10 tabel database MVP dapat dikembangkan dengan penambahan tabel berikut:

| Table | Purpose |
|---|---|
| `brief_templates` | Template brief |
| `calendar_events` | Event kalender terpisah dari task |
| `project_members` | Keanggotaan project eksplisit |
| `notification_preferences` | Preferensi notifikasi (termasuk kanal eksternal) |
| `task_comments` | Diskusi pada task |
| `storage_files` | Metadata file yang disimpan di Supabase Storage |
| `external_integrations` | Konfigurasi integrasi pihak ketiga |

Tabel tambahan tidak perlu dibuat sebelum fitur terkait benar-benar dibutuhkan.

---

## 12. Implementation Priority

| Priority | Component | Status |
|---|---|---|
| P0 | `profiles` & Roles | Planned |
| P0 | `projects` | Planned |
| P0 | `tasks` | Planned |
| P0 | `task_assignments` (dengan `is_primary`) | Planned |
| P0 | `task_reviews` | Planned |
| P0 | `task_status_history` | Planned |
| P0 | RLS, Workflow RPC & Authorization | Planned |
| P1 | `task_resources` | Planned |
| P1 | `activity_logs` | Planned |
| P1 | `task_checklists` | Planned |
| P1 | `notifications` | Planned |
| P2 | `calendar_events` | Future |
| P2 | `brief_templates` | Future |
| P2 | Google Drive API / External Notification Integration | Future |

---

## 13. Conclusion

Database DinarKR Media Workspace dirancang menggunakan PostgreSQL dengan struktur relational yang mendukung operasional internal tim media.

Struktur database berfokus pada pengelolaan pengguna, project, task, penugasan, review, approval, dan riwayat revisi.

Dengan menggunakan Supabase, database dapat terintegrasi langsung dengan Next.js melalui server-side client, Supabase Auth, dan Row Level Security.

Rancangan ini menjadi dasar implementasi database pada tahap development berikutnya.

**Next Step:**

1. Finalisasi ERD dan database schema.
2. Membuat migration SQL.
3. Mengimplementasikan authentication.
4. Mengimplementasikan RLS dan permission testing.
5. Menghubungkan database dengan Next.js.
6. Memulai pengembangan modul Project dan Task Management.

---

**Document End — DinarKR Media Workspace**


---

## 14. Pembaruan Skema v1.2 (17 Tabel & 22 Migrasi SQL)

Selain 10 tabel inti MVP (`0001` sampai `0012`) dan optimasi indeks + RPC penghitung sidebar (`0013`), skema produksi mencakup tabel tambahan, bucket storage, serta penguatan RLS melalui migrasi `0014` sampai `0022`:

| Migrasi | Objek Database | Deskripsi |
|---|---|---|
| `0013` | Composite partial indexes & `get_workspace_shell_counts()` | Optimasi query sidebar dan daftar aktif |
| `0014` | `task_dependencies` | Relasi dependensi tugas (`finish_to_start`, `start_to_start`) beserta trigger anti circular dependency |
| `0014` | `brief_templates` | Template brief produksi dengan `default_checklists` (JSONB) dan `default_priority` |
| `0015` | `task_comments` | Diskusi kronologis per tugas dengan RLS scoped dan publikasi Supabase Realtime |
| `0015` | `storage_files` + bucket privat `task-assets` | Metadata file unggahan langsung (maks. 10 MB) + policy `storage.objects` scoped per tugas |
| `0015` | `notification_preferences` | Preferensi notifikasi email per akun (`email_enabled` default `TRUE`, `email_on_assigned`, `email_on_qc`, `email_on_deadline`) |
| `0016` | `workspace_settings` + bucket publik `workspace-branding` | Identitas workspace dinamis (nama, subjudul, tagline, label tim, logo maks. 2 MB), tulis khusus Head of Media |
| `0017` | Policy RLS `task_resources` | Membatasi tambah/hapus referensi tugas secara langsung khusus Head of Media |
| `0018` | Bucket publik `profile-avatars` + policy `storage.objects` | Penyimpanan foto profil user (PNG/JPG/WEBP, maks. 2 MB) dengan isolasi tulis per folder `<auth.uid()>/...` |
| `0019` | `tasks.project_id` nullable, `tasks.custom_project_label`, RPC `create_task_with_assignments` | Membuka pembuatan tugas bagi Tim Kreatif (PIC Utama otomatis) dan mendukung tugas Request di luar proyek dengan asal request opsional |
| `0020` | `workspace_settings.allow_cross_team_task_visibility`, `can_view_task()`, `has_project_access()`, `get_workspace_shell_counts()` | Pengaturan visibilitas terbuka (read-only) untuk tugas, proyek, dan campaign antar-anggota yang dikontrol Head of Media |
| `0021` | Role `marketing` (`is_marketing()`) + tabel `workspace_assets` | Menambahkan peran `marketing` (monitor penuh read-only) serta repositori tautan Google Drive `workspace_assets` (baca semua role, tulis siapa pun kecuali `marketing`, edit/hapus pembuat atau Head) |
| `0022` | `validate_creative_assignee()`, `workspace_assets.links` (JSONB), `task_resources` RLS `UPDATE`, status `management_review`, `transition_task_workflow` (`management_review`, direct `complete`, `reopen`) | Mengizinkan Head of Media sebagai PIC, mendukung multi-link pada `workspace_assets` & hasil produksi user (plus edit/hapus link milik sendiri), menambah status `management_review` & opsi langsung `complete` / `reopen` |
| `0023` | `task_status_history` CHECK `management_review`, `tasks.submitted_for_review_at`, `transition_task_workflow` | Menyelaraskan constraint riwayat status, menghitung deadline berdasarkan pengiriman draft pertama, dan membuka keputusan Head di status `revision` |
| `0024` | `task_reviews.updated_at` + RLS `task_reviews_update_head_only` | Mengizinkan Head of Media memperbarui catatan revisi yang sudah dikirim dengan audit trail dan notifikasi ke PIC |
