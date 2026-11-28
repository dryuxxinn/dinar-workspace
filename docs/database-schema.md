# DinarKR Media Workspace
# Database Schema Documentation

**Project:** DinarKR Media Workspace  
**Document:** Database Schema  
**Version:** 1.0  
**Database Engine:** PostgreSQL  
**Database Platform:** Supabase  
**Status:** Proposed Schema  
**Architecture:** Serverless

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
    +-------------------+
    |                   |
    v                   v
projects             activity_logs
    |
    v
tasks
    |
    +-------------------+
    |         |         |
    v         v         v
task_       task_     task_
assignments reviews  resources
    |
    v
profiles

tasks
    |
    +-------------------+
    |                   |
    v                   v
task_reviews        task_checklists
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

Rancangan MVP menggunakan tabel-tabel berikut.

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
| status | VARCHAR(40) | NOT NULL | Status produksi |
| priority | VARCHAR(20) | NOT NULL | Prioritas |
| start_date | DATE | NULL | Tanggal mulai |
| due_date | TIMESTAMPTZ | NULL | Deadline |
| publish_at | TIMESTAMPTZ | NULL | Target publikasi |
| created_by | UUID | FK | Pembuat task |
| completed_at | TIMESTAMPTZ | NULL | Waktu penyelesaian |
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
- Satu task dapat memiliki beberapa anggota yang ditugaskan.
- Satu task dapat memiliki banyak review.
- Satu task dapat memiliki banyak resource.
- Satu task dapat memiliki banyak activity logs.

### 3.4 task_assignments

Menghubungkan task dengan anggota tim yang bertanggung jawab.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID assignment |
| task_id | UUID | FK | Task terkait |
| user_id | UUID | FK | Anggota tim |
| assigned_by | UUID | FK | Pemberi tugas |
| assigned_at | TIMESTAMPTZ | NOT NULL | Waktu penugasan |

Constraint:

- Kombinasi `task_id` dan `user_id` harus unik.
- Pengguna dengan role Head of Media tidak ditugaskan sebagai Creative PIC melalui mekanisme assignment ini.
- Perubahan assignment harus dicatat pada activity history.

Meskipun satu task dapat memiliki lebih dari satu anggota, sistem tetap dapat menentukan satu PIC utama melalui aturan aplikasi atau penambahan field `is_primary`.

### 3.5 task_reviews

Menyimpan riwayat pemeriksaan dan keputusan Head of Media.

| Field | Type | Constraint | Description |
|---|---|---|---|
| id | UUID | PK | ID review |
| task_id | UUID | FK | Task terkait |
| reviewer_id | UUID | FK | Head of Media |
| decision | VARCHAR(30) | NOT NULL | Hasil pemeriksaan |
| feedback | TEXT | NULL | Catatan review |
| reviewed_at | TIMESTAMPTZ | NOT NULL | Waktu pemeriksaan |

Decision:

- `revision_requested`
- `approved`

Aturan:
- Review hanya dapat dilakukan oleh Head of Media.
- Keputusan revision akan mengembalikan task ke status `revision`.
- Keputusan approved akan mengubah task menjadi `approved`.
- Setiap proses review menghasilkan record baru.
- Record review sebelumnya tidak boleh ditimpa ketika terjadi revisi.

Dengan demikian, riwayat QC dapat ditelusuri dari review pertama hingga approval terakhir.

### 3.6 task_resources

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

### 3.7 activity_logs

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
- `resource_added`

Activity logs digunakan untuk audit dan pemantauan perubahan pekerjaan.

Catatan:
Penulisan log untuk operasi sensitif sebaiknya dilakukan melalui server-side transaction atau database function agar tidak mudah dimanipulasi pengguna.

### 3.8 task_checklists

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

### 3.9 notifications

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
    PROFILES ||--o{ TASK_RESOURCES : adds
    PROFILES ||--o{ NOTIFICATIONS : receives

    PROJECTS ||--o{ TASKS : contains

    TASKS ||--o{ TASK_ASSIGNMENTS : has
    TASKS ||--o{ TASK_REVIEWS : undergoes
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
    D --> B
    C -->|Approved| E[Approved]
    E --> F[Ready to Publish]
    F --> G[Completed]
```

### 5.2 Status Rules

| Current Status | Action | Next Status | Authorized Role |
|---|---|---|---|
| brief | Start production | in_production | Creative / Head |
| in_production | Submit for QC | in_review | Assigned Creative |
| in_review | Request revision | revision | Head of Media |
| revision | Resubmit | in_review | Assigned Creative |
| in_review | Approve | approved | Head of Media |
| approved | Mark ready to publish | ready_to_publish | Head of Media |
| ready_to_publish | Complete | completed | Head of Media |

Status transition harus divalidasi di backend. Pengguna tidak boleh bebas mengubah status menjadi approved hanya dengan mengirim request langsung ke database.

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

Role awal:

| Permission | Head of Media | Creative |
|---|---|---|
| Login | Yes | Yes |
| View Dashboard | Yes | Yes |
| Create Project | Yes | No |
| Edit Project | Yes | No |
| Create Task | Yes | No |
| Assign Task | Yes | No |
| View Assigned Tasks | Yes | Yes |
| Update Assigned Task | Yes | Yes |
| Submit for QC | No | Yes |
| Review / QC | Yes | No |
| Request Revision | Yes | No |
| Approve Task | Yes | No |
| View Activity History | Yes | Yes |

Hak akses tersebut merupakan rancangan awal dan perlu disesuaikan apabila ada kebutuhan tambahan dari tim.

### 6.3 Row Level Security

RLS wajib diaktifkan pada seluruh tabel yang dapat diakses melalui Supabase API.

Aturan awal:

- Pengguna hanya dapat membaca profil sesuai kebijakan akses yang ditentukan.
- Head of Media memiliki akses manajemen terhadap project dan task.
- Creative hanya dapat mengubah task yang ditugaskan kepadanya.
- Creative tidak dapat membuat record approval.
- Hanya Head of Media yang dapat membuat keputusan review.
- Pengguna tidak boleh mengubah role miliknya sendiri.
- Activity logs tidak boleh diubah atau dihapus oleh pengguna biasa.
- Notifikasi hanya dapat diakses oleh penerimanya.

Validasi role juga harus dilakukan di server. RLS menjadi lapisan perlindungan tambahan, bukan pengganti validasi aplikasi.

---

## 7. Indexing & Performance

Untuk menjaga performa query, beberapa kolom perlu diberikan index.

| Table | Column | Purpose |
|---|---|---|
| profiles | email | Pencarian pengguna |
| projects | status | Filter project |
| projects | created_at | Pengurutan project |
| tasks | project_id | Filter berdasarkan project |
| tasks | status | Filter status produksi |
| tasks | due_date | Pemantauan deadline |
| tasks | priority | Filter prioritas |
| task_assignments | user_id | Pencarian tugas anggota |
| task_assignments | task_id | Pencarian anggota pada task |
| task_reviews | task_id | Riwayat review |
| activity_logs | entity_id, entity_type | Pencarian riwayat aktivitas |
| notifications | user_id, is_read | Pengambilan notifikasi |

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
│   ├── 20261128000400_create_assignments.sql
│   ├── 20261128000500_create_reviews.sql
│   ├── 20261128000600_create_resources.sql
│   ├── 20261128000700_create_activity_logs.sql
│   ├── 20261128000800_create_checklists.sql
│   └── 20261128000900_create_notifications.sql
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

Struktur database MVP dapat dikembangkan dengan penambahan tabel berikut:

| Table | Purpose |
|---|---|
| brief_templates | Template brief |
| calendar_events | Event kalender terpisah dari task |
| project_members | Keanggotaan project |
| notification_preferences | Preferensi notifikasi |
| task_comments | Diskusi pada task |
| task_status_history | Riwayat perubahan status terstruktur |
| storage_files | Metadata file yang disimpan di Supabase Storage |
| external_integrations | Konfigurasi integrasi pihak ketiga |

Tabel tambahan tidak perlu dibuat sebelum fitur terkait benar-benar dibutuhkan.

---

## 12. Implementation Priority

| Priority | Component | Status |
|---|---|---|
| P0 | Profiles & Roles | Planned |
| P0 | Projects | Planned |
| P0 | Tasks | Planned |
| P0 | Task Assignments | Planned |
| P0 | Task Reviews | Planned |
| P0 | RLS & Authorization | Planned |
| P1 | Task Resources | Planned |
| P1 | Activity Logs | Planned |
| P1 | Task Checklists | Planned |
| P1 | Notifications | Planned |
| P2 | Calendar Events | Future |
| P2 | Brief Templates | Future |
| P2 | Google Drive Integration | Future |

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
