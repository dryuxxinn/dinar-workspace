# DinarKR Media Workspace
# User Flow Documentation

**Project:** DinarKR Media Workspace  
**Document:** User Flow  
**Version:** 1.1 (Aligned)  
**Status:** Aligned Specification  
**Platform:** Web Application  
**Architecture:** Next.js App Router + Vercel + Supabase

---

## 1. Overview

Dokumen ini menjelaskan alur interaksi pengguna dalam DinarKR Media Workspace.

Sistem memiliki dua role utama:

1. Head of Media
2. Creative Team

Setiap pengguna harus melakukan autentikasi sebelum dapat mengakses workspace.

Alur utama sistem berpusat pada proses manajemen project, penugasan pekerjaan, produksi, review, revisi, approval, dan penyelesaian pekerjaan.

---

## 2. User Roles

### 2.1 Head of Media

Head of Media bertindak sebagai administrator operasional dan pengambil keputusan dalam proses produksi.

Fungsi utama:

- Mengelola project dan campaign.
- Membuat task.
- Menentukan PIC.
- Mengatur deadline dan prioritas.
- Memantau progres produksi.
- Melakukan QC.
- Memberikan feedback revisi.
- Memberikan approval.
- Memantau aktivitas tim.

### 2.2 Creative Team

Creative Team bertanggung jawab menjalankan pekerjaan produksi.

Fungsi utama:

- Mengakses dashboard.
- Melihat tugas yang ditugaskan.
- Membaca brief.
- Mengakses referensi produksi.
- Memperbarui progres pekerjaan.
- Mengirim hasil produksi untuk QC.
- Melakukan revisi.
- Mengirim ulang hasil revisi.

---

## 3. Authentication Flow

### 3.1 Login Process

Alur login:

1. Pengguna membuka aplikasi.
2. Sistem menampilkan halaman login.
3. Pengguna memasukkan email dan password.
4. Next.js meneruskan proses autentikasi melalui Supabase Auth.
5. Supabase memverifikasi kredensial.
6. Jika valid, session pengguna dibuat.
7. Aplikasi mengambil profil dan role pengguna.
8. Pengguna diarahkan ke dashboard.

Jika autentikasi gagal, sistem menampilkan pesan kesalahan.

### 3.2 Session Management

- Session dikelola menggunakan Supabase Auth.
- Aplikasi memverifikasi session pada server.
- Halaman workspace tidak dapat diakses tanpa autentikasi.
- Pengguna yang logout diarahkan kembali ke halaman login.
- Role pengguna diambil dari data profil yang tersimpan dan tidak boleh ditentukan sendiri oleh browser.

### 3.3 Account Management

Pada MVP, pembuatan akun dilakukan melalui mekanisme administrasi Head of Media.

Creative Team tidak diberikan akses untuk mengubah role sendiri atau membuat akun dengan hak istimewa.

---

## 4. Head of Media Flow

### 4.1 Dashboard

1. Head of Media login.
2. Sistem membuka dashboard.
3. Dashboard menampilkan:
   - Ringkasan produksi.
   - Project aktif.
   - Task berjalan.
   - Item yang membutuhkan review.
   - Task terlambat.
   - Workload anggota tim.
   - Deadline terdekat.

4. Head of Media memilih modul yang ingin dikelola.

### 4.2 Create Project

1. Membuka menu Project.
2. Memilih Create Project.
3. Mengisi nama project.
4. Mengisi deskripsi.
5. Mengatur tanggal mulai dan target selesai.
6. Menyimpan project.
7. Sistem melakukan validasi.
8. Project tersimpan di database.
9. Project muncul pada daftar project.

### 4.3 Create Task

1. Membuka project.
2. Memilih Add Task.
3. Mengisi nama pekerjaan.
4. Mengisi deskripsi dan brief.
5. Menentukan prioritas (`low`, `medium`, `high`, `urgent`).
6. Menentukan PIC (mendukung multi-PIC dengan 1 PIC utama melalui `is_primary`).
7. Menentukan deadline (`due_date`) dan target publikasi (`publish_at`) jika tersedia.
8. Menambahkan referensi Google Drive jika tersedia.
9. Menyimpan task.
10. Sistem membuat record task, assignment, status history awal, dan activity log.
11. Task muncul pada Production Board dengan status `brief`.

### 4.4 Review & QC

1. Head of Media membuka menu Approval & QC (memuat daftar antrean review dari `/api/approvals`).
2. Sistem menampilkan daftar task berstatus `in_review`.
3. Head of Media memilih task.
4. Sistem menampilkan detail task dan referensi hasil produksi.
5. Head of Media memeriksa hasil pekerjaan.
6. Head of Media memilih keputusan.

Pilihan keputusan:

- Request Revision.
- Approve.

Jika memilih Request Revision:

1. Head of Media wajib mengisi feedback revisi.
2. Sistem menyimpan record review, memperbarui status task menjadi `revision`, mencatat `task_status_history`, serta `activity_logs` secara atomik.
3. Creative Team yang ditugaskan menerima notifikasi.

Jika memilih Approve:

1. Head of Media mengonfirmasi keputusan (catatan feedback bersifat opsional).
2. Sistem menyimpan record review/approval, memperbarui status task menjadi `approved`, mencatat `task_status_history`, serta `activity_logs` secara atomik.
3. Creative Team yang ditugaskan menerima notifikasi keputusan.

### 4.5 Mark Ready to Publish

1. Head of Media membuka task berstatus Approved.
2. Memeriksa jadwal publikasi.
3. Mengatur waktu publikasi jika diperlukan.
4. Mengubah status menjadi Ready to Publish.
5. Sistem menyimpan perubahan.

### 4.6 Complete Task

1. Head of Media membuka task berstatus `ready_to_publish`.
2. Memastikan proses publikasi telah dilakukan.
3. Mengisi `publication_url` (opsional) dan catatan penyelesaian.
4. Mengubah status menjadi `completed`.
5. Sistem mencatat waktu penyelesaian (`completed_at`), `task_status_history`, dan `activity_logs` secara atomik.
6. Task tidak lagi dihitung sebagai pekerjaan aktif.

### 4.7 Cancel Task

1. Head of Media membuka task yang belum berstatus `completed`.
2. Memilih opsi Cancel Task dan mengisi alasan pembatalan (opsional).
3. Sistem mengubah status menjadi `cancelled`, mencatat `task_status_history`, serta `activity_logs` secara atomik.
4. Task tidak lagi dihitung sebagai pekerjaan aktif.

---

## 5. Creative Team Flow

### 5.1 Dashboard

1. Creative Team login.
2. Sistem membuka dashboard dengan cakupan akses (*scoped*): hanya menampilkan project dan task yang memiliki assignment untuk pengguna tersebut.
3. Pengguna melihat deadline dan prioritas.
4. Pengguna memilih task yang ingin dikerjakan.

### 5.2 View Task Detail

Informasi yang ditampilkan:

- Nama pekerjaan.
- Deskripsi dan brief.
- Nama project.
- PIC.
- Prioritas.
- Deadline.
- Referensi Google Drive.
- Checklist.
- Status pekerjaan.
- Riwayat feedback dan review.

### 5.3 Start Production

1. Creative Team membuka task yang ditugaskan.
2. Membaca brief.
3. Mengakses referensi.
4. Memulai pekerjaan.
5. Mengubah status menjadi In Production.
6. Sistem mencatat perubahan status.

### 5.4 Submit for QC

1. Creative Team menyelesaikan pekerjaan.
2. Memastikan checklist yang diwajibkan terpenuhi.
3. Menambahkan link hasil produksi.
4. Memastikan referensi dapat diakses oleh reviewer.
5. Memilih Submit for QC.
6. Sistem memvalidasi data.
7. Status task berubah menjadi In Review.
8. Head of Media menerima notifikasi.

### 5.5 Handle Revision

1. Creative Team menerima notifikasi revisi.
2. Membuka task.
3. Membaca feedback Head of Media.
4. Melakukan perbaikan.
5. Memperbarui link hasil produksi jika diperlukan.
6. Memilih Resubmit for QC.
7. Sistem menyimpan perubahan dan riwayat.
8. Status task kembali menjadi In Review.

Proses revisi dapat dilakukan berulang kali sampai hasil disetujui.

### 5.6 View Approval Result

Creative Team dapat melihat:

- Status approval.
- Feedback reviewer.
- Riwayat QC.
- Waktu persetujuan.
- Jadwal publikasi jika tersedia.

Creative Team tidak memiliki akses untuk mengubah keputusan approval.

---

## 6. Main Production Workflow

```mermaid
flowchart TD
    A[Head of Media Creates Brief] --> B[Create Task & Assign PIC]
    B --> C[Start Production: in_production]
    C --> D[Submit for QC: in_review]
    D --> E[Head of Media Reviews]
    E --> F{QC Decision}
    F -->|Request Revision| G[Revision + Wajib Feedback]
    G -->|Resubmit for QC| D
    F -->|Approve| H[Approved]
    H --> I[Ready to Publish]
    I --> J[Publication Confirmation]
    J --> K[Completed]
```

*Catatan: Head of Media dapat membatalkan task yang belum berstatus `completed` ke status `cancelled` melalui aksi Cancel Task.*

---

## 7. Task Status Management

| Status | Technical Value | Description | Responsible |
|---|---|---|---|
| Brief | `brief` | Task dibuat dan menunggu pengerjaan | Head of Media |
| In Production | `in_production` | Pekerjaan sedang dilakukan | Assigned Creative / Head of Media |
| In Review | `in_review` | Hasil menunggu QC | Head of Media |
| Revision | `revision` | Hasil membutuhkan perbaikan | Assigned Creative |
| Approved | `approved` | Hasil disetujui | Head of Media |
| Ready to Publish | `ready_to_publish` | Materi siap dipublikasikan | Head of Media |
| Completed | `completed` | Pekerjaan selesai | Head of Media |
| Cancelled | `cancelled` | Pekerjaan dibatalkan | Head of Media |

### 7.1 Transition Rules

- Task baru dimulai dari `brief`.
- Assigned Creative maupun Head of Media dapat memulai produksi (`brief` → `in_production`), mengajukan QC (`in_production` → `in_review`), dan mengajukan ulang revisi (`revision` → `in_review`) sebagai *override* operasional.
- Hanya Head of Media yang dapat memberikan keputusan QC (`request-revision` atau `approve`).
- Revisi (`in_review` → `revision`) **wajib** disertai `feedback`; catatan pada *Approve* (`in_review` → `approved`) bersifat **opsional**.
- Task yang direvisi diajukan ulang langsung ke `in_review` melalui aksi `Resubmit`.
- Task yang telah `approved` dilanjutkan ke `ready_to_publish`, lalu `completed` setelah publikasi dikonfirmasi oleh Head of Media.
- Pembatalan (`cancelled`) hanya dapat dilakukan oleh Head of Media untuk task yang belum berstatus `completed`.
- Setiap transisi status wajib tercatat secara atomik pada `task_status_history` dan `activity_logs`.

---

## 8. Calendar Flow

1. Pengguna membuka menu Calendar.
2. Sistem menampilkan jadwal produksi dan publikasi.
3. Pengguna memilih tanggal atau event.
4. Sistem menampilkan informasi task terkait.
5. Head of Media dapat mengelola jadwal.
6. Creative Team dapat melihat jadwal yang relevan dengan pekerjaannya.

Calendar menampilkan:

- Start Date.
- Deadline.
- Publication Date.
- Status pekerjaan.

Perubahan jadwal harus tersimpan dan dapat ditelusuri.

---

## 9. Notification Flow

Notifikasi internal dibuat ketika terjadi aktivitas penting.

| Event | Recipient |
|---|---|
| Task assigned | Creative PIC |
| Deadline approaching | Creative PIC |
| Submitted for QC | Head of Media |
| Revision requested | Creative PIC |
| Approved | Creative PIC |
| Schedule changed | Pengguna terkait |
| Task completed | Pengguna terkait |

Notifikasi dapat ditampilkan pada notification center dalam aplikasi.

Pengiriman email atau notifikasi eksternal belum menjadi kebutuhan MVP.

---

## 10. Error & Exception Handling

Sistem perlu menangani beberapa kondisi:

### Authentication Error

- Email atau password tidak valid.
- Session kedaluwarsa.
- Akun tidak aktif.

### Permission Error

- Creative mencoba memberikan approval.
- Pengguna mencoba mengubah task milik pengguna lain tanpa hak.
- Pengguna mencoba mengakses project tanpa izin.

### Workflow Error

- Task diajukan untuk QC sebelum siap.
- Approval dilakukan pada task yang tidak berstatus In Review.
- Revisi tidak memiliki feedback.
- Task diselesaikan sebelum siap publikasi.

### Data Error

- Project tidak ditemukan.
- Task tidak ditemukan.
- Link referensi tidak valid.
- Deadline tidak sesuai.
- Pengguna yang ditugaskan tidak aktif.

Setiap error harus menghasilkan pesan yang jelas tanpa membocorkan informasi internal database.

---

## 11. Activity History

Sistem mencatat aktivitas penting, seperti:

- Project dibuat.
- Task dibuat.
- PIC ditentukan.
- Deadline diubah.
- Status produksi berubah.
- Task diajukan untuk QC.
- Revisi diminta.
- Hasil disetujui.
- Task dinyatakan selesai.

Riwayat aktivitas digunakan untuk membantu Head of Media memantau proses dan melakukan penelusuran apabila terjadi kendala.

---

## 12. User Flow Implementation Priority

| Priority | Feature | Phase |
|---|---|---|
| P0 | Login dan session | Phase 1 |
| P0 | Role-based dashboard | Phase 2 |
| P0 | Project management | Phase 2 |
| P0 | Task management | Phase 2 |
| P0 | Assignment | Phase 2 |
| P0 | Production workflow | Phase 3 |
| P0 | QC dan approval | Phase 3 |
| P0 | Revision handling | Phase 3 |
| P1 | Calendar | Phase 4 |
| P1 | Notifications | Phase 4 |
| P1 | Activity history | Phase 4 |
| P2 | External notification | Future |

---

## 13. Conclusion

User Flow DinarKR Media Workspace dirancang untuk mendukung dua kelompok pengguna dengan tanggung jawab yang berbeda.

Head of Media berperan sebagai pengelola project dan pengambil keputusan, sedangkan Creative Team bertanggung jawab menjalankan pekerjaan produksi dan menindaklanjuti hasil review.

Seluruh workflow dirancang agar proses produksi dapat ditelusuri mulai dari brief sampai penyelesaian, termasuk riwayat QC dan revisi.

Dokumen ini menjadi acuan untuk pengembangan UI, backend API, database policies, dan pengujian sistem.

**Next Step:**

1. Inisialisasi repository Next.js + Supabase sesuai [code-structure.md](./code-structure.md) dan [deployment.md](./deployment.md).
2. Terapkan 10 tabel MVP, kebijakan RLS, dan fungsi RPC workflow sesuai [database-schema.md](./database-schema.md).
3. Implementasikan endpoint API dan validasi Zod sesuai [api-documentation.md](./api-documentation.md).
4. Lakukan pengujian fungsional, workflow, dan permission testing sesuai [security.md](./security.md).

---

**Document End — DinarKR Media Workspace**
