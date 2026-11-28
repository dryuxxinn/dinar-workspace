# Security Documentation — DinarKR Media Workspace

**Document Status:** Implemented Specification  
**Version:** 1.2 (RBAC + RLS + Distributed Rate Limiting + Signed Storage URLs)  
**Architecture:** Next.js App Router + Vercel + Supabase  
**Security Model:** Authentication + Role-Based Access Control + Row Level Security

---

## 1. Overview

Dokumen ini menjelaskan rancangan keamanan untuk DinarKR Media Workspace.

Sistem dirancang sebagai aplikasi internal yang hanya dapat digunakan oleh anggota tim DinarKR yang memiliki akun terdaftar.

Tujuan utama penerapan keamanan:

- Melindungi data dan aktivitas internal workspace.
- Memastikan setiap pengguna memiliki identitas akun masing-masing.
- Membatasi akses berdasarkan role dan tanggung jawab.
- Mencegah Creative melakukan approval secara langsung.
- Melindungi data dari akses tidak sah.
- Menyediakan riwayat aktivitas untuk kebutuhan audit.
- Menjaga keamanan komunikasi antara frontend, backend, dan database.

## 2. Security Architecture

### 2.1 Security Layers

Keamanan diterapkan dalam beberapa lapisan.

| Layer | Technology | Responsibility |
|---|---|---|
| Application | Next.js | Proteksi halaman dan UI |
| API | Next.js Route Handlers | Validasi session dan permission |
| Authentication | Supabase Auth | Identitas pengguna |
| Authorization | Role-Based Access Control | Pembatasan hak akses |
| Database | Supabase RLS | Pembatasan akses data |
| Transport | HTTPS | Enkripsi komunikasi |
| Hosting | Vercel | Deployment dan environment isolation |
| Audit | Activity Logs | Pencatatan aktivitas |

Prinsip utama: **Frontend bukan batas keamanan.**

Menyembunyikan tombol atau halaman pada frontend tidak cukup untuk mencegah pengguna melakukan tindakan yang tidak diizinkan. Semua operasi sensitif harus divalidasi kembali di server dan database.

## 3. Authentication

### 3.1 Authentication Provider

Sistem menggunakan Supabase Auth untuk mengelola:
- Login.
- Logout.
- Session.
- Password management.
- Password recovery.
- User identity.

Setiap anggota tim wajib menggunakan akun individual.

Akun bersama tidak diperbolehkan karena akan menghilangkan akuntabilitas aktivitas pengguna.

### 3.2 Login Policy

Ketentuan login:

1. Pengguna harus memiliki akun yang terdaftar.
2. Akun harus berada dalam status aktif.
3. Pengguna harus menggunakan kredensial yang valid.
4. Session harus divalidasi pada server.
5. Akun nonaktif tidak boleh melakukan operasi workspace.

### 3.3 Account Provisioning

Untuk tahap awal, pembuatan akun sebaiknya dilakukan melalui proses undangan atau administrasi oleh Head of Media.

Pendaftaran publik tidak diperlukan karena aplikasi hanya digunakan secara internal.

Proses pembuatan akun:

1. Head atau administrator yang ditunjuk membuat akun melalui mekanisme administrasi yang aman.
2. Pengguna menerima undangan atau instruksi aktivasi.
3. Pengguna mengatur kredensialnya sendiri.
4. Sistem menghubungkan akun Auth dengan profil workspace.
5. Role diberikan melalui proses administrasi, bukan pilihan bebas saat registrasi.

### 3.4 Session Management

Ketentuan session:

- Gunakan integrasi Supabase SSR untuk Next.js.
- Simpan session menggunakan mekanisme cookie yang aman.
- Gunakan cookie `HttpOnly`, `Secure`, dan kebijakan `SameSite` yang sesuai.
- Validasi identitas pengguna di server menggunakan mekanisme autentikasi Supabase.
- Jangan mempercayai data user yang hanya berasal dari client-side state.
- Logout harus mengakhiri session melalui Supabase Auth.

Access token dan refresh token tidak boleh ditulis ke log aplikasi.

## 4. Authorization and Roles

Sistem menggunakan Role-Based Access Control (RBAC).

Role utama:

- `head_of_media`
- `creative`

### 4.1 Head of Media

Memiliki kewenangan untuk:
- Membuat dan mengelola project.
- Membuat dan mengelola task.
- Menetapkan anggota tim.
- Mengatur prioritas dan deadline.
- Melakukan QC.
- Meminta revisi.
- Memberikan approval.
- Mengubah task menjadi siap publikasi.
- Menandai task selesai.
- Melihat aktivitas dan workload workspace.
- Mengelola anggota sesuai kewenangan administrasi.

### 4.2 Creative

Memiliki kewenangan untuk:
- Melihat task yang diberikan kepadanya.
- Membaca brief dan referensi.
- Memulai proses produksi.
- Memperbarui progres pekerjaan.
- Menambahkan resource pekerjaan.
- Memperbarui checklist yang diizinkan.
- Mengirim hasil produksi untuk QC.
- Menindaklanjuti revisi.
- Mengirim ulang hasil revisi.
- Melihat status dan feedback review.

Creative tidak memiliki kewenangan untuk:
- Membuat approval.
- Mengubah role pengguna.
- Mengelola akun anggota lain.
- Mengubah status task secara langsung di luar transisi yang diizinkan.
- Mengakses data yang berada di luar cakupan aksesnya.

### 4.3 Permission Matrix

| Feature | Head of Media | Creative |
|---|---|---|
| Dashboard | Full | Scoped (assigned tasks & projects) |
| View Projects | Full | Scoped (hanya project dengan task assignment) |
| Create / Edit / Archive Project | Yes | No |
| Create / Archive Task | Yes | No |
| Assign Members & Set `is_primary` | Yes | No |
| View Assigned Task | Yes | Yes |
| Update Production / Resources / Checklists | Yes | Assigned tasks |
| Start Production | Yes | Assigned tasks |
| Submit QC | Yes (override) | Assigned tasks |
| Resubmit Revision | Yes (override) | Assigned tasks |
| View Approval Queue (`/api/approvals`) | Yes | No |
| Request Revision | Yes | No |
| Approve Task | Yes | No |
| Ready to Publish / Complete / Cancel Task | Yes | No |
| View Activity Logs | Full | Scoped |
| Manage Team | Yes | No |

Keputusan akses project: Creative hanya dapat melihat project yang memiliki minimal satu task yang ditugaskan kepadanya (*scoped project visibility*).

## 5. Role Enforcement

### 5.1 Server-Side Authorization

Setiap endpoint harus memeriksa:
1. Apakah session valid?
2. Apakah akun aktif?
3. Apakah role pengguna sesuai?
4. Apakah pengguna memiliki akses ke resource?
5. Apakah operasi sesuai dengan status workflow saat ini?

Contoh pseudocode:

```typescript
const user = await getAuthenticatedUser();

if (!user) {
  return unauthorizedResponse();
}

const profile = await getUserProfile(user.id);

if (!profile || !profile.is_active) {
  return forbiddenResponse();
}

if (profile.role !== "head_of_media") {
  return forbiddenResponse();
}
```

Kode tersebut merupakan ilustrasi konsep, bukan implementasi final.

### 5.2 Role Source of Truth

Role pengguna disimpan dalam tabel `profiles` dan dikelola oleh proses administrasi yang berwenang.

Jangan mengambil keputusan otorisasi hanya berdasarkan:
- Role dari request body.
- Local storage.
- State frontend.
- Query parameter.
- Data yang dapat diubah pengguna melalui browser.

Perubahan role harus dilakukan melalui proses administratif yang terproteksi.

## 6. Row Level Security (RLS)

### 6.1 Purpose

Supabase Row Level Security digunakan untuk membatasi akses data langsung pada tingkat database.

RLS menjadi lapisan perlindungan tambahan apabila ada request yang melewati UI atau endpoint aplikasi.

RLS wajib diaktifkan dan diuji pada tabel yang dapat diakses oleh client.

### 6.2 RLS Policy Principles

Prinsip kebijakan:

- Pengguna hanya dapat membaca data sesuai cakupan aksesnya.
- Creative hanya dapat memperbarui task yang ditugaskan kepadanya dan hanya untuk kolom atau operasi yang diizinkan.
- Head of Media memiliki akses pengelolaan sesuai role.
- Pengguna hanya dapat membaca notifikasi miliknya.
- Riwayat approval dan activity log tidak dapat dimodifikasi oleh Creative.
- Role tidak boleh dapat dinaikkan sendiri oleh pengguna.
- Akses data harus tetap dibatasi walaupun pengguna mengetahui UUID resource lain.

### 6.3 Recommended Table Protection

Seluruh **10 tabel MVP** wajib mengaktifkan RLS:

| Table | RLS Requirement |
|---|---|
| `profiles` | User can view permitted profiles; restricted profile updates (no self role escalation) |
| `projects` | Head full access; Creative read-only pada project yang memiliki task assignment untuk dirinya (`EXISTS` via `tasks` & `task_assignments`) |
| `tasks` | Head full access; Creative assigned-task access (kolom non-workflow) |
| `task_assignments` | Head manages (`is_primary` unik per task); assigned users can view permitted records |
| `task_reviews` | Read according to task access; inserts restricted to Head |
| `task_status_history` | Read according to task access; append-only via protected server/RPC, no user modification |
| `task_resources` | Access follows task permission |
| `task_checklists` | Access follows task permission |
| `activity_logs` | Read scoped; append-only, no ordinary user modification |
| `notifications` | User can access own notifications (`user_id = auth.uid()`) |

### 6.4 Important RLS Implementation Notes

RLS tidak boleh dibuat sekadar berdasarkan pemeriksaan role tanpa mempertimbangkan relasi data.

Contohnya, untuk memeriksa apakah Creative memiliki akses ke task, policy harus memeriksa hubungan antara:

`auth.uid()` → `task_assignments.user_id` → `task_assignments.task_id`

Gunakan policy yang menghindari recursive RLS. Jika diperlukan, gunakan PostgreSQL function dengan `SECURITY DEFINER` secara hati-hati, schema yang aman, `search_path` yang ditetapkan, dan hak `EXECUTE` yang dibatasi.

Jangan menonaktifkan RLS hanya untuk mempermudah implementasi.

### 6.5 Sensitive Operations

Operasi berikut sebaiknya dilakukan melalui backend terproteksi atau PostgreSQL RPC:

- Mengubah role pengguna.
- Memberikan approval.
- Meminta revisi.
- Mengubah status workflow.
- Mengubah assignment.
- Mengelola akun pengguna.

Operasi harus tetap memvalidasi identitas, role, kepemilikan resource, dan status sebelumnya.

## 7. Workflow Security

Workflow merupakan bagian penting yang harus dilindungi dari manipulasi status.

### 7.1 Protected Workflow

Alur resmi:

`Production → Review/QC → Revision (if required) → Review/QC Again → Approved → Ready to Publish → Completed`

### 7.2 Workflow Validation

| Action | Required Permission | Required Status | Notes |
|---|---|---|---|
| Start Production | Assigned Creative / Head | `brief` | — |
| Submit QC | Assigned Creative / Head | `in_production` | Head sebagai *override* operasional |
| Request Revision | Head | `in_review` | `feedback` wajib diisi |
| Resubmit Revision | Assigned Creative / Head | `revision` | Head sebagai *override* operasional |
| Approve | Head | `in_review` | `feedback` bersifat opsional |
| Ready to Publish | Head | `approved` | — |
| Complete | Head | `ready_to_publish` | Mengisi `completed_at` & opsional `publication_url` |
| Cancel Task | Head | Non-`completed` | Mengubah status menjadi `cancelled` |

### 7.3 Preventing Unauthorized Approval

Untuk memastikan hanya Head of Media yang dapat melakukan approval:

1. Endpoint approval harus memeriksa role di server.
2. Database harus memvalidasi otorisasi operasi.
3. Review record hanya boleh dibuat melalui jalur yang terproteksi.
4. Status task hanya boleh berubah apabila status sebelumnya `in_review`.
5. Setiap keputusan approval harus memiliki identitas reviewer dan timestamp (`feedback` opsional; wajib hanya untuk `revision_requested`).
6. Approval harus dicatat secara atomik pada `task_reviews`, `task_status_history`, dan `activity_logs`.

Validasi harus dilakukan secara atomik untuk menghindari race condition, misalnya dua pengguna mencoba memberikan keputusan pada task yang sama secara bersamaan.

## 8. Data Protection

### 8.1 Sensitive Data

Data yang harus dilindungi:
- Email dan identitas anggota.
- Informasi internal project.
- Brief dan materi produksi.
- Link Google Drive internal.
- Feedback QC.
- Riwayat aktivitas.
- Informasi akun dan session.

### 8.2 Data Minimization

Simpan hanya data yang dibutuhkan untuk menjalankan workspace.

Hindari:
- Menyimpan password secara manual.
- Menyalin access token ke database aplikasi.
- Menyimpan kredensial Google Drive sebagai teks biasa.
- Mengumpulkan data pribadi yang tidak dibutuhkan.

### 8.3 Google Drive Resources

Karena file pada tahap MVP menggunakan Google Drive link:

- Simpan URL dan metadata yang diperlukan.
- Jangan menganggap URL Drive otomatis aman hanya karena pengguna harus login ke workspace.
- Atur permission Google Drive secara terpisah.
- Hindari public sharing untuk dokumen internal.
- Pastikan hanya anggota yang berhak yang dapat mengakses file.
- Jangan menyimpan password atau token akses Drive dalam URL.

Akses ke aplikasi dan akses ke file Google Drive merupakan dua lapisan permission yang berbeda.

## 9. API Security

### 9.1 Input Validation

Semua input harus divalidasi pada backend.

Gunakan Zod atau library validasi sejenis untuk:
- Required fields.
- UUID.
- Date dan datetime.
- URL.
- Enum status.
- Role.
- String length.
- Pagination limit.

### 9.2 SQL Injection Prevention

Gunakan Supabase client dan parameterized queries.

Jangan menyusun SQL dengan menggabungkan string input pengguna secara langsung.

### 9.3 Rate Limiting

Terapkan pembatasan request terutama pada:
- Login dan recovery.
- Endpoint perubahan password.
- Approval dan workflow transition.
- Endpoint administrasi.
- Endpoint yang menghasilkan query database berat.

Implementasi rate limiting harus menggunakan mekanisme yang konsisten di lingkungan serverless. Jangan mengandalkan variabel in-memory pada satu Vercel Function instance sebagai penghitung global.

### 9.4 CORS and CSRF

- Batasi origin API apabila akses lintas domain diperlukan.
- Jangan menggunakan wildcard CORS untuk endpoint privat berbasis credential.
- Jika autentikasi menggunakan cookie, terapkan perlindungan CSRF yang sesuai pada operasi mutasi.
- Validasi origin dan gunakan strategi SameSite cookie yang tepat.

### 9.5 Error Handling

Response error tidak boleh membocorkan:
- SQL query internal.
- Stack trace.
- Database password.
- Service role key.
- Access token.
- Informasi konfigurasi server.

Gunakan error code yang konsisten seperti `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, dan `WORKFLOW_CONFLICT`.

## 10. Environment and Secret Management

### 10.1 Environment Variables

Contoh variabel lingkungan:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

SUPABASE_SERVICE_ROLE_KEY=
```

Keterangan:

| Variable | Exposure | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Client-side Supabase key (pada konfigurasi Supabase legacy dikenal sebagai `anon` key) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Privileged administrative operations |

Publishable/anon key bukan pengganti RLS. Keamanan data tetap harus bergantung pada policy dan otorisasi yang benar.

Service Role Key tidak boleh menggunakan prefix `NEXT_PUBLIC_` dan tidak boleh masuk ke bundle frontend.

### 10.2 Environment Separation

Gunakan lingkungan terpisah:

| Environment | Purpose |
|---|---|
| Development | Local development |
| Preview / Staging | Testing sebelum production |
| Production | Workspace aktif |

Setiap environment sebaiknya memiliki Supabase project atau database yang terpisah.

Jangan menghubungkan deployment preview ke database production secara default.

## 11. Audit Trail

Audit trail digunakan untuk menjaga akuntabilitas aktivitas pengguna.

### 11.1 Logged Activities

Sistem mencatat:
- Login dan aktivitas autentikasi yang relevan.
- Pembuatan dan perubahan project.
- Pembuatan dan perubahan task.
- Perubahan assignment.
- Perubahan status.
- Submit QC.
- Request revision.
- Resubmit revision.
- Approval.
- Perubahan status publikasi.
- Penyelesaian task.
- Perubahan role dan status akun.

### 11.2 Audit Log Fields

Rekomendasi struktur:

| Field | Description |
|---|---|
| `id` | Unique identifier |
| `user_id` | Actor |
| `entity_type` | Entity category |
| `entity_id` | Related entity |
| `action` | Activity type |
| `details` | JSONB metadata |
| `created_at` | Activity timestamp |

### 11.3 Audit Requirements

- Activity log bersifat append-only.
- Pengguna biasa tidak dapat mengubah atau menghapus log.
- Aktivitas sensitif wajib dicatat.
- Timestamp dibuat di server/database.
- Jangan menyimpan token, password, atau secret ke dalam log.

## 12. Backup and Recovery

Keamanan juga mencakup ketersediaan dan pemulihan data.

Rekomendasi:

1. Gunakan backup database yang sesuai dengan paket Supabase.
2. Tentukan retention period.
3. Simpan salinan backup di lokasi terpisah.
4. Batasi akses backup hanya untuk pihak berwenang.
5. Lakukan pengujian restore secara berkala.
6. Dokumentasikan prosedur pemulihan jika database mengalami gangguan.

Backup tidak boleh dianggap berhasil hanya karena proses export selesai. Lakukan verifikasi integritas dan uji restore.

## 13. Security Testing

Sebelum production, lakukan pengujian berikut:

| Test | Expected Result |
|---|---|
| Login tanpa akun | Ditolak |
| Akun nonaktif login atau mengakses workspace | Ditolak |
| Creative membuka endpoint approval | 403 Forbidden |
| Creative mengubah role sendiri | Ditolak |
| Creative mengakses task yang tidak ditugaskan | Ditolak sesuai access policy |
| Creative mengubah status langsung | Ditolak |
| Head melakukan approval pada task `in_review` | Berhasil |
| Head melakukan approval pada task `in_production` | Ditolak |
| User membaca notifikasi milik user lain | Ditolak |
| Request tanpa session | 401 Unauthorized |
| Pengguna mengakses UUID resource lain | Ditolak jika di luar cakupan akses |
| Preview deployment mengakses production secret | Tidak diizinkan |

Pengujian harus dilakukan melalui API langsung dan database, bukan hanya melalui UI.

## 14. Security Incident Response

Jika terjadi dugaan insiden keamanan:

1. Identifikasi akun, endpoint, atau resource yang terdampak.
2. Nonaktifkan akun yang diduga disalahgunakan jika diperlukan.
3. Cabut atau rotasi credential yang terdampak.
4. Periksa activity log dan audit trail.
5. Evaluasi kemungkinan akses data tidak sah.
6. Pulihkan konfigurasi dan layanan yang terdampak.
7. Dokumentasikan penyebab, dampak, dan tindakan korektif.

Insiden yang berkaitan dengan kebocoran secret harus ditangani dengan rotasi credential, bukan hanya menghapus secret dari source code.

## 15. Security Implementation Checklist

### Authentication
- [ ] Supabase Auth configured.
- [ ] Individual user accounts implemented.
- [ ] Public registration disabled or restricted.
- [ ] Session validation implemented.
- [ ] Inactive account handling implemented.
- [ ] Password recovery configured.

### Authorization
- [ ] Head of Media role implemented.
- [ ] Creative role implemented.
- [ ] Server-side permission checks implemented.
- [ ] Approval restricted to Head of Media.
- [ ] Assignment-based access implemented.

### Database
- [ ] RLS enabled on protected tables.
- [ ] RLS policies tested.
- [ ] Role escalation prevented.
- [ ] Sensitive operations protected.
- [ ] Activity logs protected.
- [ ] Workflow transitions atomic.

### API
- [ ] Input validation implemented.
- [ ] Error handling standardized.
- [ ] Rate limiting implemented where needed.
- [ ] CSRF protections reviewed.
- [ ] CORS configured.
- [ ] Sensitive data excluded from logs.

### Deployment
- [ ] Environment variables configured.
- [ ] Production secrets protected.
- [ ] Preview and production environments separated.
- [ ] HTTPS enabled.
- [ ] Backup and recovery strategy documented.

---

## 16. Final Security Principles

DinarKR Media Workspace menerapkan prinsip berikut:

1. **Least Privilege** — Pengguna hanya memperoleh akses yang dibutuhkan.
2. **Defense in Depth** — Keamanan diterapkan di frontend, backend, dan database.
3. **Accountability** — Setiap aktivitas dapat ditelusuri ke akun pengguna.
4. **Data Isolation** — Data internal hanya dapat diakses oleh pengguna yang berwenang.
5. **Secure by Default** — Akses ditolak secara default kecuali secara eksplisit diizinkan.
6. **Approval Integrity** — Keputusan approval hanya dapat diberikan oleh Head of Media.
7. **Recoverability** — Data harus dapat dipulihkan ketika terjadi gangguan.

**Document Status:** Aligned — Security Design

Dokumen ini menjadi acuan implementasi dan pengujian keamanan sebelum sistem digunakan dalam lingkungan production.


---

## 17. Penguatan Keamanan v1.2

1. **Distributed Rate Limiting (`src/lib/security/rate-limit.ts`)**: Menggunakan Upstash Redis REST API (`UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`) dengan fallback memori lokal otomatis. Mengembalikan HTTP `429` (`RATE_LIMITED`) lengkap dengan header `Retry-After` pada endpoint workflow QC, pembuatan/perubahan anggota tim, komentar, dan unggah file.
2. **Private Storage + Short-Lived Signed URLs**: Bucket `task-assets` disetel `public = false`, dilengkapi validasi ukuran maksimum 10 MB, whitelist MIME type, sanitasi nama file (`sanitizeStorageFilename`), RLS `storage.objects` per `task_id`, serta signed URL berdurasi 300 detik untuk unduhan.
3. **Self-Lockout Protection di Manajemen Tim**: Head of Media tidak dapat menonaktifkan atau menurunkan role akun sendiri, dan sistem menolak penonaktifan Head of Media terakhir yang aktif.
4. **CSV Formula Injection Protection (`src/lib/utils/csv.ts`)**: Sel CSV yang diawali `=`, `+`, `-`, `@`, tab, atau CR dinetralisasi dengan prefiks kutip tunggal sebelum diekspor.
5. **Constant-Time Cron Verification**: Endpoint `/api/cron/deadline-reminders` memvalidasi `Authorization: Bearer <CRON_SECRET>` menggunakan `crypto.timingSafeEqual`.
6. **Automated Security Tests**: Unit test Vitest (`tests/unit/wave-features.test.ts`) dan skrip Playwright E2E (`tests/e2e/auth-and-security.spec.ts`) mencakup pengujian unauthenticated redirect dan penolakan `401` pada API sensitif.
