# API Documentation — DinarKR Media Workspace

**Document Status:** Implemented Specification  
**Version:** 1.2 (MVP + Collaboration, Admin, Cron & Preferences)  
**Architecture:** Next.js App Router + Vercel Serverless Functions + Supabase  
**API Style:** RESTful JSON

---

## 1. Overview

Dokumen ini menjelaskan rancangan API untuk DinarKR Media Workspace. API berfungsi sebagai penghubung antara frontend aplikasi, database Supabase, dan layanan autentikasi.

API dirancang untuk mendukung:
- Authentication dan session management.
- Project dan campaign management.
- Task dan production management.
- Assignment anggota tim.
- Review, QC, approval, dan revision.
- Task resources dan checklist.
- Notification dan activity tracking.
- Dashboard dan workload monitoring.

Seluruh API menggunakan format JSON untuk request dan response, kecuali proses autentikasi yang ditangani oleh Supabase Auth SDK.

## 2. API Architecture

### 2.1 Technology Stack

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js App Router | User interface |
| Backend API | Next.js Route Handlers | Request processing |
| Hosting | Vercel | Serverless deployment |
| Database | Supabase PostgreSQL | Data persistence |
| Authentication | Supabase Auth | Login and session |
| Authorization | Server-side checks + RLS | Access control |
| Realtime | Supabase Realtime | Live data updates |

### 2.2 API Base Path

Base path yang digunakan pada tahap MVP:

`/api`

Contoh:

`/api/projects`  
`/api/tasks`  
`/api/approvals`

Versioning seperti `/api/v1` dapat diterapkan ketika diperlukan perubahan kontrak API yang signifikan.

### 2.3 Request Format

Semua request menggunakan JSON kecuali dinyatakan berbeda.

Headers:

```http
Content-Type: application/json
Authorization: Bearer <access_token>
```

Token autentikasi diperoleh melalui Supabase Auth. Implementasi aplikasi dapat menggunakan session berbasis cookie yang dikelola Supabase SSR.

## 3. Authentication

Authentication ditangani langsung oleh Supabase Auth, bukan dengan membuat sistem autentikasi terpisah.

### 3.1 Authentication Operations

| Operation | Method | Endpoint / SDK |
|---|---|---|
| Login | POST | Supabase Auth `signInWithPassword` |
| Logout | POST | Supabase Auth `signOut` |
| Get session | GET | Supabase Auth `getSession` |
| Get current user | GET | Supabase Auth `getUser` |
| Password recovery | POST | Supabase Auth `resetPasswordForEmail` |

### 3.2 User Profile

**GET `/api/profile`**

Mengambil informasi profil pengguna yang sedang login.

Example response:

```json
{
  "data": {
    "id": "user-uuid",
    "full_name": "Creative Member",
    "email": "creative@example.com",
    "role": "creative",
    "is_active": true
  }
}
```

**PATCH `/api/profile`**

Memperbarui informasi profil yang diizinkan, seperti nama dan avatar.

Role tidak boleh diubah melalui endpoint profil oleh pengguna biasa.

## 4. Project Management API

Digunakan untuk mengelola project atau campaign media.

### 4.1 Get Projects

**GET `/api/projects`**

Mengambil daftar project sesuai hak akses pengguna. Head of Media dapat melihat seluruh project, sedangkan Creative hanya melihat project yang memiliki minimal satu task yang ditugaskan kepadanya (*scoped project visibility*).

Query parameters:

| Parameter | Type | Description |
|---|---|---|
| `search` | string | Pencarian nama project |
| `status` | string | Filter status project |
| `page` | number | Nomor halaman |
| `limit` | number | Jumlah data per halaman |

### 4.2 Create Project

**POST `/api/projects`**

Permission: Head of Media only.

Request:

```json
{
  "name": "DinarKR Campaign November",
  "description": "Campaign media bulan November",
  "start_date": "2026-11-01",
  "end_date": "2026-11-30"
}
```

### 4.3 Get Project Detail

**GET `/api/projects/{projectId}`**

Mengambil detail project beserta ringkasan task yang terkait.

### 4.4 Update Project

**PATCH `/api/projects/{projectId}`**

Permission: Head of Media only.

### 4.5 Archive Project

**POST `/api/projects/{projectId}/archive`**

Mengarsipkan project tanpa menghapus riwayat dan data task.

Permission: Head of Media only.

## 5. Task Management API

Task merupakan unit utama dalam proses produksi konten.

### 5.1 Get Tasks

**GET `/api/tasks`**

Mengambil daftar task berdasarkan akses pengguna.

Query parameters:

| Parameter | Type | Description |
|---|---|---|
| `project_id` | UUID | Filter berdasarkan project |
| `status` | string | Filter status task |
| `priority` | string | Filter prioritas |
| `assignee_id` | UUID | Filter anggota yang ditugaskan |
| `due_date_from` | date | Batas awal deadline |
| `due_date_to` | date | Batas akhir deadline |
| `page` | number | Nomor halaman |
| `limit` | number | Jumlah data per halaman |

Creative hanya dapat mengakses task yang memang diizinkan untuk dilihat berdasarkan kebijakan akses workspace.

### 5.2 Create Task

**POST `/api/tasks`**

Permission: Head of Media only.

Request:

```json
{
  "project_id": "project-uuid",
  "title": "Instagram Reels - Product Introduction",
  "description": "Membuat video pengenalan produk",
  "priority": "high",
  "due_date": "2026-11-29T17:00:00Z",
  "publish_at": "2026-11-30T10:00:00Z",
  "assignee_ids": [
    "user-uuid-1",
    "user-uuid-2"
  ],
  "primary_assignee_id": "user-uuid-1"
}
```

Nilai `priority` yang didukung: `low`, `medium`, `high`, `urgent`. Jika `primary_assignee_id` diisi, nilainya harus termasuk dalam `assignee_ids` dan ditandai `is_primary = true`. Task baru memiliki status awal `brief` dan langsung mencatat entri awal di `task_status_history`.

### 5.3 Get Task Detail

**GET `/api/tasks/{taskId}`**

Mengambil detail task, termasuk:
- Informasi project.
- Deskripsi dan brief.
- Assignment anggota (beserta penanda `is_primary`).
- Deadline dan jadwal publikasi.
- Resources.
- Checklist.
- Review history (`task_reviews`).
- Status history (`task_status_history`).
- Activity history (`activity_logs`).

### 5.4 Update Task

**PATCH `/api/tasks/{taskId}`**

Memperbarui informasi task yang diizinkan.

Perubahan assignment, deadline, brief, atau prioritas dibatasi sesuai role dan kebijakan akses.

Perubahan status workflow tidak dilakukan melalui endpoint PATCH umum. Gunakan endpoint transisi status khusus.

### 5.5 Delete Task

**DELETE `/api/tasks/{taskId}`**

Permission: Head of Media only.

Penghapusan menggunakan soft-delete/arsip dengan mengisi kolom `archived_at` agar riwayat pekerjaan, review, dan audit log tetap terjaga.

## 6. Task Assignment API

Mengelola anggota yang bertanggung jawab atas suatu task (mendukung multi-PIC dengan maksimal 1 PIC utama melalui `is_primary`).

### 6.1 Assign Members

**POST `/api/tasks/{taskId}/assignments`**

Permission: Head of Media only.

Request:

```json
{
  "user_ids": [
    "user-uuid-1",
    "user-uuid-2"
  ],
  "primary_assignee_id": "user-uuid-1"
}
```

### 6.2 Set Primary PIC

**PATCH `/api/tasks/{taskId}/assignments/{userId}`**

Menetapkan anggota yang sudah ditugaskan sebagai PIC utama (`is_primary = true`) sekaligus menonaktifkan flag `is_primary` pada PIC lain pada task yang sama secara atomik.

Permission: Head of Media only.

Request:

```json
{
  "is_primary": true
}
```

### 6.3 Remove Assignment

**DELETE `/api/tasks/{taskId}/assignments/{userId}`**

Menghapus anggota dari assignment task.

Permission: Head of Media only.

### 6.4 Get Assignments

**GET `/api/tasks/{taskId}/assignments`**

Mengambil daftar anggota yang ditugaskan beserta status `is_primary`.

## 7. Workflow and Status API

Perubahan status menggunakan dedicated action endpoints agar setiap transisi dapat divalidasi berdasarkan role dan status sebelumnya.

### 7.1 Start Production

**POST `/api/tasks/{taskId}/start`**

Permission: Assigned Creative atau Head of Media sesuai kebijakan operasional.

Mengubah status:

`brief` → `in_production`

### 7.2 Submit for QC

**POST `/api/tasks/{taskId}/submit-review`**

Permission: Creative yang ditugaskan atau Head of Media.

Mengubah status:

`in_production` → `in_review`

Request:

```json
{
  "note": "Produksi selesai dan siap untuk proses QC.",
  "resource_urls": [
    "https://drive.google.com/example"
  ]
}
```

Resource URL bersifat opsional jika sudah ditambahkan melalui endpoint resources.

### 7.3 Request Revision

**POST `/api/tasks/{taskId}/request-revision`**

Permission: Head of Media only.

Mengubah status:

`in_review` → `revision`

Request:

```json
{
  "feedback": "Perbaiki color grading dan tambahkan subtitle."
}
```

Feedback wajib diisi agar Creative mengetahui bagian yang harus diperbaiki.

### 7.4 Resubmit Revision

**POST `/api/tasks/{taskId}/resubmit`**

Permission: Assigned Creative atau Head of Media sesuai kebijakan operasional.

Mengubah status:

`revision` → `in_review`

Request:

```json
{
  "note": "Revisi telah diselesaikan sesuai feedback."
}
```

### 7.5 Approve Task

**POST `/api/tasks/{taskId}/approve`**

Permission: Head of Media only.

Mengubah status:

`in_review` → `approved`

Request (`feedback` bersifat opsional):

```json
{
  "feedback": "Konten telah sesuai dan disetujui."
}
```

Hanya Head of Media yang dapat memberikan keputusan approval.

### 7.6 Mark as Ready to Publish

**POST `/api/tasks/{taskId}/ready-to-publish`**

Permission: Head of Media only.

Mengubah status:

`approved` → `ready_to_publish`

### 7.7 Complete Task

**POST `/api/tasks/{taskId}/complete`**

Permission: Head of Media only.

Mengubah status:

`ready_to_publish` → `completed`

Request:

```json
{
  "publication_url": "https://example.com/published-content",
  "note": "Konten telah dipublikasikan."
}
```

`publication_url` bersifat opsional dan disimpan pada kolom `tasks.publication_url` (serta dapat dirujuk pada riwayat aktivitas).

### 7.8 Cancel Task

**POST `/api/tasks/{taskId}/cancel`**

Permission: Head of Media only.

Mengubah status task yang belum berstatus `completed` menjadi `cancelled`.

Request (`note` bersifat opsional):

```json
{
  "note": "Campaign dijadwalkan ulang oleh klien."
}
```

### 7.9 Workflow Transition Rules

| Current Status | Action | Next Status | Authorized Role | Notes |
|---|---|---|---|---|
| `brief` | Start production | `in_production` | Assigned Creative / Head | — |
| `in_production` | Submit for QC | `in_review` | Assigned Creative / Head | Head sebagai *override* operasional |
| `in_review` | Request revision | `revision` | Head | `feedback` wajib diisi |
| `revision` | Resubmit | `in_review` | Assigned Creative / Head | Head sebagai *override* operasional |
| `in_review` | Approve | `approved` | Head | `feedback` opsional |
| `approved` | Ready to publish | `ready_to_publish` | Head | — |
| `ready_to_publish` | Complete | `completed` | Head | Mengisi `completed_at` & opsional `publication_url` |
| Non-`completed` | Cancel task | `cancelled` | Head | `note` opsional |

Revision dapat dilakukan berulang kali sampai Head of Media memberikan approval.

Setiap transisi harus:
1. Memvalidasi status saat ini.
2. Memvalidasi identitas, status akun aktif, dan role pengguna.
3. Memvalidasi kelengkapan data yang diperlukan.
4. Memperbarui status task.
5. Menyimpan riwayat status pada `task_status_history`.
6. Menyimpan record review pada `task_reviews` (untuk `request-revision` dan `approve`).
7. Mencatat `activity_logs` dan menghasilkan `notifications` jika diperlukan.

Seluruh operasi penting tersebut wajib dilakukan secara atomik melalui transaksi database atau PostgreSQL RPC.

## 8. Review and Approval API

### 8.1 Get Approval Queue

**GET `/api/approvals`**

Permission: Head of Media only.

Mengambil daftar antrean task yang berstatus `in_review` dan membutuhkan keputusan QC/approval dari Head of Media. Mendukung query `project_id`, `priority`, `page`, dan `limit`.

### 8.2 Get Review History

**GET `/api/tasks/{taskId}/reviews`**

Mengambil seluruh riwayat review dan keputusan QC.

Contoh response:

```json
{
  "data": [
    {
      "id": "review-uuid",
      "decision": "revision_requested",
      "feedback": "Tambahkan subtitle.",
      "reviewer": {
        "full_name": "Head of Media"
      },
      "reviewed_at": "2026-11-28T10:00:00Z"
    },
    {
      "id": "review-uuid-2",
      "decision": "approved",
      "feedback": "Sudah sesuai.",
      "reviewer": {
        "full_name": "Head of Media"
      },
      "reviewed_at": "2026-11-29T10:00:00Z"
    }
  ]
}
```

### 8.3 Approval Constraints

- Creative tidak dapat melakukan approval maupun mengakses `/api/approvals`.
- Approval harus berasal dari Head of Media.
- Keputusan review disimpan sebagai riwayat (*append-only*), bukan menimpa keputusan sebelumnya.
- `feedback` wajib tersedia ketika keputusan adalah `revision_requested`, dan bersifat opsional ketika keputusan adalah `approved`.
- Approval hanya dapat dilakukan ketika task berada pada status `in_review`.

## 9. Task Resources API

Digunakan untuk menyimpan referensi pekerjaan seperti Google Drive, desain, video, dokumen brief, dan external links.

### 9.1 Add Resource

**POST `/api/tasks/{taskId}/resources`**

Request:

```json
{
  "name": "Final Video Draft",
  "url": "https://drive.google.com/example",
  "resource_type": "google_drive"
}
```

### 9.2 Get Resources

**GET `/api/tasks/{taskId}/resources`**

### 9.3 Delete Resource

**DELETE `/api/tasks/{taskId}/resources/{resourceId}`**

Penghapusan dibatasi berdasarkan kepemilikan resource dan kebijakan role.

Pada MVP, file tidak diunggah langsung ke aplikasi. Sistem hanya menyimpan URL eksternal.

## 10. Checklist API

### 10.1 Get Checklist

**GET `/api/tasks/{taskId}/checklists`**

### 10.2 Create Checklist Item

**POST `/api/tasks/{taskId}/checklists`**

Request:

```json
{
  "title": "Review aspect ratio",
  "position": 1
}
```

### 10.3 Update Checklist Item

**PATCH `/api/checklists/{checklistId}`**

Request:

```json
{
  "is_completed": true
}
```

### 10.4 Delete Checklist Item

**DELETE `/api/checklists/{checklistId}`**

Akses perubahan checklist perlu dibatasi pada anggota yang berhak mengelola task tersebut.

## 11. Dashboard API

Dashboard menyediakan ringkasan informasi berdasarkan role pengguna.

**GET `/api/dashboard`**

Contoh response:

```json
{
  "data": {
    "summary": {
      "total_projects": 5,
      "total_tasks": 24,
      "in_production": 8,
      "in_review": 4,
      "revision": 3,
      "completed": 9
    },
    "upcoming_deadlines": [],
    "recent_activities": [],
    "pending_approvals": []
  }
}
```

Data yang dikembalikan harus disesuaikan dengan hak akses pengguna.

Head of Media dapat melihat ringkasan workspace dan pending approvals. Creative dapat melihat task yang relevan dengan assignment dan aksesnya.

## 12. Notification API

### 12.1 Get Notifications

**GET `/api/notifications`**

Query parameters:

- `is_read`
- `page`
- `limit`

### 12.2 Mark as Read

**PATCH `/api/notifications/{notificationId}/read`**

### 12.3 Mark All as Read

**POST `/api/notifications/read-all`**

Pengguna hanya dapat mengakses dan memperbarui notifikasi miliknya sendiri.

Realtime notification dapat menggunakan Supabase Realtime tanpa perlu membuat koneksi WebSocket terpisah.

## 13. Activity Log API

**GET `/api/activity-logs`**

Mengambil riwayat aktivitas berdasarkan akses pengguna.

Query parameters:

- `entity_type`
- `entity_id`
- `user_id`
- `date_from`
- `date_to`
- `page`
- `limit`

Activity log digunakan untuk mencatat:
- Project dibuat atau diperbarui.
- Task dibuat atau diubah.
- Assignment diperbarui.
- Produksi dimulai.
- Task dikirim untuk QC.
- Revisi diminta atau dikirim ulang.
- Approval diberikan.
- Task diselesaikan.

Activity log bersifat append-only dari sisi aplikasi. Pengguna biasa tidak diperbolehkan mengubah atau menghapus riwayat aktivitas.

## 14. Standard Response Format

### 14.1 Success Response

```json
{
  "data": {
    "id": "task-uuid",
    "title": "Instagram Reels",
    "status": "in_production"
  },
  "meta": {
    "message": "Task retrieved successfully"
  }
}
```

### 14.2 Error Response

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not authorized to perform this action."
  }
}
```

### 14.3 HTTP Status Codes

| Status Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 204 | Request successful, no response body |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Insufficient permission |
| 404 | Resource not found |
| 409 | Invalid workflow transition or conflict |
| 422 | Validation error |
| 429 | Too many requests |
| 500 | Internal server error |

Error response tidak boleh mengekspos stack trace, database credentials, service role key, atau informasi internal sensitif.

## 15. Pagination and Filtering

Endpoint yang mengembalikan daftar data menggunakan pagination.

Example:

`GET /api/tasks?page=1&limit=20`

Response:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

Default limit disarankan 20 data per request. Terapkan batas maksimum agar query tidak mengambil data dalam jumlah berlebihan.

## 16. Security and Authorization

Seluruh endpoint harus menerapkan autentikasi dan otorisasi.

### 16.1 Authorization Rules

| Action | Head of Media | Creative |
|---|---|---|
| View dashboard | Full | Scoped (assigned tasks & projects) |
| View projects | Full | Scoped (hanya project dengan task assignment) |
| Create / Update / Archive project | Yes | No |
| Create / Archive task | Yes | No |
| Assign members & set `is_primary` | Yes | No |
| View assigned task | Yes | Yes |
| Update production progress / resources / checklists | Yes | Assigned tasks |
| Start production | Yes | Assigned tasks |
| Submit for QC | Yes (override) | Assigned tasks |
| Resubmit revision | Yes (override) | Assigned tasks |
| View approval queue (`/api/approvals`) | Yes | No |
| Request revision | Yes | No |
| Approve task | Yes | No |
| Mark ready to publish / Complete / Cancel task | Yes | No |
| View activity logs | Full | Scoped |
| Manage team | Yes | No |

### 16.2 Security Requirements

1. Semua endpoint privat wajib memvalidasi session pengguna.
2. Role dan status akun diperiksa di server.
3. Jangan mempercayai role yang dikirim dari frontend.
4. Terapkan Supabase Row Level Security pada tabel yang dapat diakses melalui client.
5. Validasi input menggunakan schema validation seperti Zod.
6. Jangan pernah mengekspos Supabase Service Role Key di browser.
7. Gunakan transaksi untuk perubahan status workflow.
8. Batasi akses resource berdasarkan hak akses task.
9. Terapkan rate limiting pada endpoint sensitif.
10. Catat aktivitas penting untuk kebutuhan audit.

## 17. Implementation Guidelines

### 17.1 Next.js Route Handlers

API dibuat menggunakan Next.js App Router dan diselaraskan dengan [code-structure.md](./code-structure.md):

```text
src/app/
└── api/
    ├── profile/
    │   └── route.ts
    ├── projects/
    │   ├── route.ts
    │   └── [projectId]/
    │       ├── route.ts
    │       └── archive/
    │           └── route.ts
    ├── tasks/
    │   ├── route.ts
    │   └── [taskId]/
    │       ├── route.ts
    │       ├── assignments/
    │       │   ├── route.ts
    │       │   └── [userId]/
    │       │       └── route.ts
    │       ├── start/
    │       │   └── route.ts
    │       ├── submit-review/
    │       │   └── route.ts
    │       ├── request-revision/
    │       │   └── route.ts
    │       ├── resubmit/
    │       │   └── route.ts
    │       ├── approve/
    │       │   └── route.ts
    │       ├── ready-to-publish/
    │       │   └── route.ts
    │       ├── complete/
    │       │   └── route.ts
    │       ├── cancel/
    │       │   └── route.ts
    │       ├── reviews/
    │       │   └── route.ts
    │       ├── resources/
    │       │   ├── route.ts
    │       │   └── [resourceId]/
    │       │       └── route.ts
    │       └── checklists/
    │           └── route.ts
    ├── checklists/
    │   └── [checklistId]/
    │       └── route.ts
    ├── approvals/
    │   └── route.ts
    ├── notifications/
    │   ├── route.ts
    │   ├── read-all/
    │   │   └── route.ts
    │   └── [notificationId]/
    │       └── read/
    │           └── route.ts
    ├── activity-logs/
    │   └── route.ts
    └── dashboard/
        └── route.ts
```

### 17.2 Recommended Backend Structure

Sesuai arsitektur **Feature-Based Modular Monolith** pada [code-structure.md](./code-structure.md), business logic dan schema validasi ditempatkan di dalam masing-masing domain pada `src/features/`, sementara infrastruktur bersama berada di `src/lib/`:

```text
src/
├── features/
│   ├── projects/
│   │   ├── schemas/project.schema.ts
│   │   └── services/project.service.ts
│   ├── tasks/
│   │   ├── schemas/task.schema.ts
│   │   └── services/task.service.ts
│   ├── workflow/
│   │   ├── schemas/workflow.schema.ts
│   │   └── services/
│   │       ├── workflow.service.ts
│   │       ├── submit-review.service.ts
│   │       ├── request-revision.service.ts
│   │       └── approve-task.service.ts
│   ├── approvals/
│   │   └── services/approval.service.ts
│   └── notifications/
│       └── services/notification.service.ts
└── lib/
    ├── supabase/
    │   ├── client.ts
    │   ├── server.ts
    │   ├── middleware.ts
    │   └── admin.ts
    ├── permissions/
    │   └── permissions.ts
    └── errors/
        └── app-error.ts
```

`admin.ts` hanya boleh digunakan pada server untuk operasi yang benar-benar membutuhkan hak istimewa. Jangan mengimpor modul tersebut ke Client Components.

### 17.3 Database Transaction

Operasi workflow seperti approval, request revision, dan cancel harus menjaga konsistensi antara:
- `tasks` (status, `completed_at`, `publication_url`).
- `task_reviews` (untuk review/revisi/approval).
- `task_status_history` (riwayat transisi status).
- `activity_logs` (audit trail).
- `notifications` (notifikasi penerima terkait).

Seluruh operasi tersebut wajib dijalankan secara atomik melalui PostgreSQL function/RPC atau transaksi database. Jangan mengandalkan beberapa request terpisah yang dapat meninggalkan data dalam kondisi tidak konsisten.

## 18. Testing Requirements

Sebelum deployment, setiap endpoint perlu diuji.

| Test Category | Test Scenario |
|---|---|
| Authentication | Request tanpa session |
| Authorization | Creative mencoba melakukan approval |
| Validation | Field wajib tidak dikirim |
| Workflow | Task melompat dari produksi langsung ke approved |
| Assignment | Creative mengubah task pengguna lain |
| Data isolation | Pengguna mengakses data di luar cakupannya |
| Concurrency | Dua approval dilakukan bersamaan |
| Resource | URL tidak valid atau akses tidak diizinkan |
| Pagination | Limit melebihi batas |
| Error handling | Database gagal atau timeout |

Pengujian role dan RLS harus dilakukan menggunakan akun Head of Media dan Creative yang berbeda.

## 19. Development Priority

| Phase | API Scope | Priority |
|---|---|---|
| 1 | Authentication and Profile | Critical |
| 2 | Projects CRUD | Critical |
| 3 | Tasks CRUD and Assignments | Critical |
| 4 | Workflow and Approval | Critical |
| 5 | Resources and Checklists | High |
| 6 | Dashboard | High |
| 7 | Notifications and Activity Logs | High |
| 8 | Advanced Filtering and Reporting | Medium |

## 20. Resolved Design Decisions

Keputusan yang telah ditetapkan untuk kontrak API MVP:

1. **Visibilitas project untuk Creative:** Creative hanya dapat melihat project yang memiliki task assignment untuk dirinya (*scoped*).
2. **Multi-PIC pada task:** Satu task mendukung beberapa Creative dengan maksimal 1 PIC utama melalui flag `is_primary` (`primary_assignee_id`).
3. **Catatan saat QC/Approval:** `feedback` wajib diisi pada `request-revision`, dan bersifat opsional pada `approve`.
4. **Konfirmasi publikasi:** Pada MVP, publikasi dilakukan secara manual di platform media sosial dan dicatat melalui `POST /api/tasks/{taskId}/complete` (dengan `publication_url` opsional).
5. **Kanal notifikasi:** MVP menggunakan in-app notification + Supabase Realtime; integrasi email/WhatsApp ditunda ke tahap P2/Future.

---

**Document Status:** Aligned — MVP API Contract

Dokumen ini menjadi acuan implementasi backend yang telah diselaraskan dengan database schema, code structure, dan security design.


---

## 21. Tambahan Endpoint API v1.2

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `POST` | `/api/team/members` | `head_of_media` | Membuat akun Auth + profil anggota baru (rate-limited) |
| `PATCH` | `/api/team/members/[userId]` | `head_of_media` | Ubah nama, role, atau status aktif/nonaktif dengan proteksi akun sendiri & Head terakhir |
| `POST` | `/api/team/members/[userId]/password` | `head_of_media` | Mengubah password anggota tim lain (rate-limited, audit trail tanpa menyimpan password) |
| `POST` | `/api/brief-templates/seed` | `head_of_media` | Memuat 6 preset template standar DinarKR secara idempoten |
| `GET` | `/api/tasks/[taskId]/comments` | Scoped | Membaca daftar komentar pada tugas |
| `POST` | `/api/tasks/[taskId]/comments` | Scoped | Mengirim komentar baru, mencatat audit log, dan memicu notifikasi (rate-limited) |
| `DELETE` | `/api/tasks/[taskId]/comments/[commentId]` | Pemilik / Head | Menghapus komentar |
| `GET` | `/api/tasks/[taskId]/files` | Scoped | Daftar file unggahan langsung di bucket `task-assets` |
| `POST` | `/api/tasks/[taskId]/files` | Scoped | Unggah `multipart/form-data` (`file`, maks. 10 MB, validasi MIME, rate-limited) |
| `GET` | `/api/tasks/[taskId]/files/[fileId]` | Scoped | Membuat short-lived signed download URL (5 menit) |
| `DELETE` | `/api/tasks/[taskId]/files/[fileId]` | Pengunggah / Head | Menghapus objek di Storage dan baris metadata `storage_files` |
| `GET` | `/api/assets` | Authenticated (termasuk `marketing`) | Daftar asset tautan Google Drive (mendukung banyak link per asset via `links[]`) dengan filter kategori, proyek, pencarian, serta nama pembuat |
| `POST` | `/api/assets` | `head_of_media`, `creative` (bukan `marketing`) | Menambah asset Google Drive baru dengan satu atau banyak link (`links[]` maks. 10, rate-limited) |
| `PATCH` | `/api/assets/[assetId]` | Pembuat / `head_of_media` | Mengubah detail atau daftar tautan Drive asset (rate-limited) |
| `DELETE` | `/api/assets/[assetId]` | Pembuat / `head_of_media` | Menghapus asset dari daftar workspace (rate-limited) |
| `POST` | `/api/projects/[projectId]/reopen` | `head_of_media` | Memulai kembali proyek yang berstatus `completed` atau `archived` menjadi `active` (rate-limited) |
| `POST` | `/api/tasks/[taskId]/management-review` | `head_of_media` | Meneruskan tugas `in_review` ke status `management_review` dengan catatan opsional (rate-limited) |
| `POST` | `/api/tasks/[taskId]/reopen` | `head_of_media` | Membuka kembali tugas `completed` atau `cancelled` menjadi `in_production` (rate-limited) |
| `PATCH` | `/api/tasks/[taskId]/resources/[resourceId]` | Pemilik link hasil produksi / `head_of_media` | Mengubah nama atau URL tautan hasil produksi (Referensi Brief tetap khusus Head of Media) |
| `PATCH` | `/api/tasks/[taskId]/reviews/[reviewId]` | `head_of_media` | Memperbarui catatan revisi yang sudah dikirim, mencatat audit log, dan mengirim notifikasi ke PIC (rate-limited) |
| `POST` | `/api/auth/forgot-password` | Publik (rate-limited) | Mengirim email tautan pemulihan password menuju `/auth/callback` -> `/reset-password` via Resend (fallback Supabase Auth SMTP) |
| `PATCH` | `/api/workspace-settings` | `head_of_media` | Memperbarui identitas workspace dan/atau toggle `allow_cross_team_task_visibility` (visibilitas baca lintas tim untuk tugas, proyek, dan campaign) |
| `POST` | `/api/tasks` | Authenticated | Membuat tugas produksi (proyek resmi atau Request dengan `project_id: null` + `custom_project_label` opsional); Tim Kreatif otomatis menjadi PIC Utama & Head menerima notifikasi |
| `POST` | `/api/profile/avatar` | Authenticated | Unggah foto profil `multipart/form-data` (`file`, PNG/JPG/WEBP maks. 2 MB) ke bucket `profile-avatars` & update `profiles.avatar_url` |
| `DELETE` | `/api/profile/avatar` | Authenticated | Hapus foto profil dari bucket `profile-avatars` dan reset `profiles.avatar_url` menjadi `null` |
| `GET` | `/api/notifications/preferences` | `head_of_media` | Membaca preferensi notifikasi email (khusus Head of Media) |
| `PATCH` | `/api/notifications/preferences` | `head_of_media` | Memperbarui preferensi notifikasi email (khusus Head of Media) |
| `POST` | `/api/notifications/test-email` | `head_of_media` | Mengirim email uji coba Resend ke email Head of Media (rate-limited 3x / 5 menit) |
| `GET` | `/api/cron/deadline-reminders` | Bearer `CRON_SECRET` | Job pengingat deadline H-1 yang idempoten (in-app + email opsional) |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/timeline/dependencies*`, `/api/brief-templates*` | Scoped / Head | Manajemen dependensi timeline dan template brief |
