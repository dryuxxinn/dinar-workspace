# Deployment Documentation — DinarKR Media Workspace

**Document Status:** Implemented Specification  
**Version:** 1.2 (Vercel `sin1` + Cron + Optional Upstash & Resend)  
**Deployment Architecture:** Next.js App Router + Vercel + Supabase  
**Deployment Model:** Git-based Continuous Deployment (CD)

---

## 1. Overview

Dokumen ini menjelaskan strategi deployment DinarKR Media Workspace dari lingkungan pengembangan hingga production.

Aplikasi menggunakan pendekatan serverless sehingga tidak memerlukan server VPS yang harus dikelola secara manual untuk menjalankan frontend dan backend.

Komponen utama deployment:

- Next.js sebagai aplikasi utama.
- Vercel sebagai hosting dan serverless runtime.
- Supabase sebagai database PostgreSQL dan authentication provider.
- GitHub atau GitLab sebagai version control.
- Vercel Git Integration untuk Preview dan Production Deployment.
- Supabase CLI untuk pengelolaan database migrations.

## 2. Deployment Architecture

### 2.1 Infrastructure Overview

```text
                Developer
                    |
                    v
             Git Repository
             (GitHub/GitLab)
                    |
          +---------+---------+
          |                   |
          v                   v
    Preview Branch       Main Branch
          |                   |
          v                   v
    Vercel Preview      Vercel Production
          |                   |
          +---------+---------+
                    |
                    v
               Next.js App
          (Frontend + API Routes)
                    |
                    v
              Supabase Cloud
          +---------+----------+
          |         |          |
          v         v          v
      PostgreSQL   Auth     Realtime
```

### 2.2 Infrastructure Components

| Component | Platform | Responsibility |
|---|---|---|
| Source Code | GitHub / GitLab | Version control |
| Application | Next.js | Frontend and backend |
| Hosting | Vercel | Application deployment |
| Runtime | Vercel Functions | API execution |
| Database | Supabase | PostgreSQL |
| Authentication | Supabase Auth | User authentication |
| Realtime | Supabase Realtime | Live workspace updates |
| Database CLI | Supabase CLI | Migration management |

### 2.3 Deployment Principles

1. Source code disimpan dalam Git repository.
2. Setiap perubahan dikembangkan melalui feature branch.
3. Pull Request atau Merge Request digunakan untuk proses review.
4. Preview Deployment digunakan untuk pengujian.
5. Production Deployment hanya berasal dari branch production yang ditentukan.
6. Database migration dikelola menggunakan Supabase CLI.
7. Secret dan environment variables tidak disimpan dalam repository.

## 3. Environment Strategy

Sistem menggunakan pemisahan lingkungan agar pengembangan dan pengujian tidak mengganggu workspace production.

### 3.1 Development

Digunakan oleh developer untuk:
- Mengembangkan fitur.
- Menjalankan aplikasi secara lokal.
- Menguji integrasi database.
- Menjalankan migration.
- Melakukan debugging.

Local development dapat menggunakan Supabase Cloud project khusus development atau Supabase Local melalui CLI.

### 3.2 Preview / Staging

Digunakan untuk:
- Menguji fitur sebelum production.
- Melakukan review tampilan.
- Menguji role Head of Media dan Creative.
- Memvalidasi workflow.
- Menguji perubahan database dan API.

Preview deployment harus menggunakan database non-production.

### 3.3 Production

Digunakan oleh anggota tim DinarKR untuk aktivitas operasional.

Production berisi:
- Data project aktif.
- Task produksi.
- Assignment anggota.
- Review dan approval.
- Activity logs.
- Notification.

Akses production dibatasi untuk pengguna workspace yang telah memiliki akun aktif.

### 3.4 Environment Comparison

| Environment | Application | Database | Purpose |
|---|---|---|---|
| Development | Local Next.js | Supabase Dev / Local | Development |
| Preview | Vercel Preview | Supabase Staging | Testing |
| Production | Vercel Production | Supabase Production | Operational |

**Important:** Jangan menggunakan database production sebagai database default untuk Preview Deployment.

## 4. Git Repository Strategy

### 4.1 Recommended Branch Structure

```text
main
  |
  +---- develop
          |
          +---- feature/authentication
          |
          +---- feature/project-management
          |
          +---- feature/task-workflow
          |
          +---- feature/dashboard
```

### 4.2 Branch Responsibilities

| Branch | Responsibility |
|---|---|
| `main` | Production-ready code |
| `develop` | Integration and development testing |
| `feature/*` | Individual feature development |
| `fix/*` | Non-urgent bug fixes toward `develop` |
| `hotfix/*` | Urgent production fixes |

### 4.3 Development Workflow

1. Developer membuat feature branch dari `develop`.
2. Developer mengimplementasikan fitur.
3. Developer menjalankan lint, type checking, dan tests.
4. Developer membuat Pull Request atau Merge Request.
5. Perubahan diperiksa melalui code review.
6. Perubahan digabungkan ke `develop`.
7. Preview Deployment diuji.
8. Perubahan yang sudah siap digabungkan ke `main`.
9. Vercel menjalankan Production Deployment.

Untuk tim kecil, workflow dapat disederhanakan dengan feature branch langsung menuju `main`, selama Preview Deployment dan review tetap dilakukan.

## 5. Vercel Configuration

### 5.1 Project Setup

Langkah konfigurasi:

1. Membuat akun Vercel.
2. Menghubungkan GitHub atau GitLab.
3. Mengimpor repository DinarKR Media Workspace.
4. Memilih framework preset Next.js.
5. Mengatur root directory jika aplikasi berada di subfolder.
6. Mengatur environment variables.
7. Menjalankan deployment pertama.

### 5.2 Build Configuration

Rekomendasi konfigurasi awal:

| Configuration | Value |
|---|---|
| Framework Preset | Next.js |
| Build Command | `pnpm build` |
| Install Command | `pnpm install --frozen-lockfile` |
| Development Command | `pnpm dev` |
| Output Directory | Next.js default |

Gunakan package manager dan lockfile yang konsisten di seluruh lingkungan.

### 5.3 Deployment Types

**Preview Deployment**

Dibuat ketika perubahan dikirim ke branch atau Pull Request yang terhubung dengan Vercel.

Contoh penggunaan:
- Menguji fitur login.
- Menguji dashboard.
- Menguji task workflow.
- Memeriksa perubahan UI.
- Melakukan acceptance testing.

**Production Deployment**

Dibuat ketika perubahan pada production branch berhasil di-deploy.

Production branch direkomendasikan menggunakan `main`.

## 6. Supabase Configuration

### 6.1 Project Setup

Buat Supabase project terpisah untuk development dan production.

Staging dapat menggunakan project tersendiri ketika proses pengujian mulai membutuhkan data dan konfigurasi yang lebih representatif.

### 6.2 Database Setup

Database utama menggunakan PostgreSQL dengan **10 tabel MVP**:

- `profiles`
- `projects`
- `tasks`
- `task_assignments`
- `task_reviews`
- `task_status_history`
- `task_resources`
- `task_checklists`
- `activity_logs`
- `notifications`

Konfigurasi tabel, index, constraints, functions/RPC, dan RLS harus dikelola melalui migration files.

### 6.3 Authentication Setup

Konfigurasi Supabase Auth:

1. Mengaktifkan metode login yang digunakan.
2. Membatasi pendaftaran publik.
3. Menentukan URL aplikasi yang diizinkan.
4. Mengatur Site URL dan Redirect URLs.
5. Mengonfigurasi password recovery.
6. Menguji session pada local, preview, dan production.

Tambahkan URL production serta URL preview yang memang diperlukan ke konfigurasi redirect. Hindari mengizinkan pola URL yang terlalu luas.

### 6.4 Realtime Configuration

Supabase Realtime digunakan sebagai mekanisme sinkronisasi utama (dengan *fallback* refresh berkala 30 detik bila koneksi terputus, selaras dengan [system-doc.md](./system-doc.md)) untuk:
- Pembaruan status task.
- Notifikasi baru.
- Perubahan approval.
- Pembaruan dashboard tertentu.

Aktifkan Realtime hanya untuk tabel dan event yang dibutuhkan.

Pastikan akses data tetap mengikuti kebijakan RLS.

## 7. Environment Variables

### 7.1 Required Variables

Konfigurasi standar (selaras dengan [security.md](./security.md)):

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

SUPABASE_SERVICE_ROLE_KEY=
```

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` adalah kunci publik klien Supabase (pada proyek Supabase legacy sebelumnya dikenal sebagai `anon` key).

`SUPABASE_SERVICE_ROLE_KEY` hanya digunakan di server untuk operasi administratif yang memang membutuhkan akses istimewa dan tidak boleh memakai prefix `NEXT_PUBLIC_`.

### 7.2 Environment Variable Management

| Variable | Local | Preview | Production |
|---|---|---|---|
| Supabase URL | Dev URL | Staging URL | Production URL |
| Publishable Key | Dev Key | Staging Key | Production Key |
| Service Role Key | Dev Secret | Staging Secret | Production Secret |

### 7.3 Secret Management Rules

- Jangan commit `.env.local`.
- Sertakan `.env.example` tanpa nilai secret.
- Jangan memasukkan service role key ke Client Components.
- Jangan menggunakan prefix `NEXT_PUBLIC_` untuk secret.
- Batasi akses pengelolaan environment variables.
- Rotasi credential jika terjadi kebocoran.
- Gunakan secret berbeda untuk setiap environment.

## 8. Database Migration Strategy

### 8.1 Migration Management

Database schema dikelola menggunakan Supabase CLI.

Struktur direktori:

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
└── seed.sql
```

Struktur di atas menggunakan format timestamp 14-digit standar Supabase CLI dan selaras dengan [database-schema.md](./database-schema.md) serta [code-structure.md](./code-structure.md).

### 8.2 Migration Workflow

1. Developer membuat perubahan schema di local environment.
2. Developer membuat migration file.
3. Migration diterapkan ke database development.
4. Developer menguji query, constraints, dan RLS.
5. Perubahan migration diperiksa melalui code review.
6. Migration diterapkan ke staging.
7. Setelah tervalidasi, migration diterapkan ke production.
8. Aplikasi di-deploy dengan kompatibilitas schema yang sudah dipastikan.

### 8.3 Production Migration Rules

- Jangan melakukan perubahan schema production secara manual tanpa migration.
- Jangan menghapus kolom yang masih digunakan aplikasi aktif.
- Jangan menjalankan migration yang belum diuji.
- Lakukan backup sebelum perubahan berisiko tinggi.
- Pertimbangkan kompatibilitas antara versi aplikasi lama dan schema baru.
- Gunakan pendekatan expand-and-contract untuk perubahan schema yang berpotensi memutus kompatibilitas.

Migration database tidak boleh dianggap otomatis aman hanya karena deployment aplikasi berhasil.

## 9. CI/CD Pipeline

### 9.1 Pipeline Overview

```text
Developer Push
      |
      v
Git Repository
      |
      v
Pull Request / Merge Request
      |
      v
Code Review
      |
      v
Lint + Type Check + Tests
      |
      v
Vercel Preview Deployment
      |
      v
Functional Testing
      |
      v
Merge to Main
      |
      v
Production Deployment
      |
      v
Smoke Test
      |
      v
Application Live
```

### 9.2 Quality Checks

Sebelum deployment, jalankan (selaras dengan [code-structure.md](./code-structure.md)):

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Pastikan `package.json` mendefinisikan `"typecheck": "tsc --noEmit"` dan script `test` sesuai test runner (`vitest` / `playwright`) yang dikonfigurasi pada repository.

### 9.3 Deployment Responsibility

| Process | Responsible Component |
|---|---|
| Source management | Git |
| Code review | Developer / reviewer |
| Lint and type check | CI pipeline |
| Preview deployment | Vercel |
| Production deployment | Vercel |
| Database migration | Supabase CLI |
| Functional testing | Development team |

Vercel Git Integration dapat menangani deployment aplikasi tanpa harus membuat pipeline deployment manual yang kompleks.

CI tambahan dapat digunakan untuk menjalankan pemeriksaan kualitas kode sebelum merge.

## 10. Domain and HTTPS

### 10.1 Domain Configuration

Aplikasi dapat menggunakan domain khusus setelah domain project ditentukan.

Contoh format:

`workspace.example.com`

Domain tersebut hanya contoh dan belum menjadi domain resmi project.

### 10.2 DNS Configuration

Konfigurasi DNS dilakukan melalui penyedia DNS atau domain registrar.

Jika menggunakan Cloudflare:
- Tambahkan domain ke Cloudflare.
- Konfigurasikan DNS record sesuai instruksi Vercel.
- Verifikasi domain melalui Vercel.
- Pastikan konfigurasi SSL/TLS sesuai kebutuhan.
- Uji redirect HTTP ke HTTPS.

Jangan menyalin nilai DNS dari contoh dokumentasi tanpa memeriksa nilai aktual yang diberikan Vercel untuk domain tersebut.

### 10.3 Authentication URL Configuration

Setelah domain production aktif:

- Atur Site URL pada Supabase Auth.
- Tambahkan URL callback yang diperlukan.
- Tambahkan URL password recovery.
- Uji login dan logout.
- Uji proses recovery password.

## 11. Deployment Rollback

Rollback digunakan ketika deployment terbaru menyebabkan gangguan.

### 11.1 Application Rollback

Jika terjadi masalah pada aplikasi:

1. Identifikasi deployment yang bermasalah.
2. Periksa deployment sebelumnya yang masih berjalan dengan baik.
3. Gunakan mekanisme rollback atau redeploy dari Vercel.
4. Jalankan smoke test.
5. Periksa log dan error aplikasi.
6. Dokumentasikan penyebab masalah.

Rollback aplikasi tidak otomatis mengembalikan perubahan database.

### 11.2 Database Rollback

Database rollback harus direncanakan terpisah.

Jika migration menyebabkan masalah:
- Evaluasi apakah perubahan dapat diperbaiki dengan migration baru.
- Hindari menghapus data untuk mengembalikan schema.
- Pulihkan backup hanya jika benar-benar diperlukan.
- Periksa integritas data setelah pemulihan.
- Pastikan aplikasi kompatibel dengan schema yang dipulihkan.

Untuk perubahan schema yang tidak kompatibel, migration forward-fix sering kali lebih aman daripada mencoba membalikkan migration secara otomatis.

## 12. Monitoring and Logging

### 12.1 Application Monitoring

Gunakan Vercel Logs untuk memantau:
- Error pada serverless functions.
- Kegagalan API.
- Build failures.
- Deployment failures.
- Runtime issues.

### 12.2 Database Monitoring

Gunakan Supabase Dashboard untuk memantau:
- Database health.
- Query performance.
- Database connections.
- Authentication activity.
- Realtime usage.
- Database resource consumption.

### 12.3 Application Audit

Gunakan `activity_logs` untuk melacak aktivitas operasional workspace.

Log aplikasi dan audit log merupakan dua hal berbeda:
- Application logs digunakan untuk troubleshooting.
- Audit logs digunakan untuk menelusuri aktivitas pengguna.

Jangan menyimpan password, access token, atau secret di kedua jenis log tersebut.

## 13. Performance and Serverless Considerations

Karena backend menggunakan Vercel Serverless Functions, sistem tidak berjalan sebagai proses server permanen.

Pertimbangan implementasi:

1. Hindari proses panjang yang tidak sesuai batas runtime deployment.
2. Gunakan pagination untuk query data.
3. Gunakan index PostgreSQL pada kolom yang sering difilter.
4. Hindari query berulang yang tidak diperlukan.
5. Gunakan connection management yang sesuai untuk PostgreSQL serverless.
6. Jangan membuat koneksi database baru secara berlebihan.
7. Gunakan Supabase Realtime untuk update event yang diperlukan.
8. Hindari menjalankan background worker permanen di dalam Route Handler.

Untuk pekerjaan terjadwal atau background task di masa mendatang, gunakan scheduler atau layanan background yang sesuai. Vercel Functions bukan pengganti proses worker yang berjalan terus-menerus.

## 14. Deployment Checklist

### Repository
- [ ] Repository telah dibuat.
- [ ] Branch strategy telah ditentukan.
- [ ] `.gitignore` telah dikonfigurasi.
- [ ] `.env.example` tersedia.
- [ ] Lockfile tersedia.
- [ ] Build dan lint berhasil.

### Vercel
- [ ] Repository terhubung ke Vercel.
- [ ] Framework preset Next.js terdeteksi.
- [ ] Build configuration benar.
- [ ] Environment variables dikonfigurasi.
- [ ] Preview Deployment berhasil.
- [ ] Production Deployment berhasil.

### Supabase
- [ ] Development project tersedia.
- [ ] Production project tersedia.
- [ ] Database schema sudah diterapkan.
- [ ] RLS telah diaktifkan dan diuji.
- [ ] Authentication telah dikonfigurasi.
- [ ] Redirect URL sudah benar.
- [ ] Realtime telah dikonfigurasi sesuai kebutuhan.
- [ ] Backup strategy tersedia.

### Security
- [ ] Service role key tidak terekspos.
- [ ] Environment preview terpisah dari production.
- [ ] HTTPS aktif.
- [ ] Akun internal telah dibuat.
- [ ] Permission Head of Media dan Creative sudah diuji.
- [ ] Approval endpoint sudah diuji.

### Production Readiness
- [ ] Login dan logout berhasil.
- [ ] Project CRUD berhasil.
- [ ] Task CRUD berhasil.
- [ ] Assignment berhasil.
- [ ] Workflow QC berhasil.
- [ ] Revision dan approval berhasil.
- [ ] Notification berhasil.
- [ ] Dashboard menampilkan data sesuai role.
- [ ] Backup dan recovery sudah diverifikasi.
- [ ] Rollback procedure telah dipahami.

## 15. Recommended Deployment Phases

| Phase | Activities | Expected Result |
|---|---|---|
| Phase 1 | Repository and local setup | Development environment ready |
| Phase 2 | Supabase setup | Database and Auth ready |
| Phase 3 | Vercel integration | Preview deployment ready |
| Phase 4 | Migration and RLS | Database structure secured |
| Phase 5 | Functional testing | Core features validated |
| Phase 6 | Production configuration | Production environment ready |
| Phase 7 | Production deployment | Workspace available |
| Phase 8 | Monitoring and maintenance | Operational stability |

## 16. Final Deployment Principles

DinarKR Media Workspace menggunakan prinsip deployment berikut:

1. **Git-based Deployment** — Semua perubahan aplikasi dikelola melalui repository.
2. **Environment Separation** — Development, Preview, dan Production dipisahkan.
3. **Controlled Migration** — Perubahan database melalui migration yang tervalidasi.
4. **Secure Configuration** — Credential dan secret disimpan di environment variables.
5. **Preview Before Production** — Perubahan diuji sebelum dirilis.
6. **Recoverability** — Rollback dan backup disiapkan sebelum operasional.
7. **Minimal Infrastructure Maintenance** — Hosting dan backend memanfaatkan layanan managed dan serverless.

**Document Status:** Aligned — Deployment Strategy

Dokumen ini menjadi pedoman deployment dan operasional teknis DinarKR Media Workspace sebelum sistem digunakan secara production.


---

## 17. Konfigurasi Deployment v1.2

### 17.1 Region & Cron (`vercel.json`)
- Region Serverless Function disetel ke `sin1` (Singapura) agar sedekat mungkin dengan pengguna Indonesia dan region Supabase Asia Tenggara.
- Vercel Cron dijadwalkan harian pada pukul `01:00 UTC` (`08:00 WIB`) ke `/api/cron/deadline-reminders` dengan autentikasi `CRON_SECRET`.

### 17.2 Environment Variables Tambahan (Opsional di `.env.example`)
- `CRON_SECRET`: Rahasia Bearer untuk melindungi `/api/cron/deadline-reminders`.
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: Mengaktifkan rate limiting terdistribusi lintas instance serverless (fallback memori lokal jika kosong).
- `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL` & `NEXT_PUBLIC_APP_URL`: Mengaktifkan pengiriman email HTML eksternal otomatis (default pengirim `DinarKR Media Workspace <noreply@workspace.qncreativehub.com>` dan tautan tombol ke `https://workspace.qncreativehub.com`). Gunakan tombol **Kirim email uji coba** di `/settings` untuk memverifikasi koneksi Resend + domain setelah deploy.
- `NEXT_PUBLIC_BRAND_LOGO_URL`: URL gambar logo opsional untuk slot `BrandWordmark`.

### 17.3 Urutan Migrasi SQL
Pastikan seluruh 15 berkas migrasi pada `supabase/migrations/` (`0001` sampai `0015`) sudah dijalankan secara berurutan di Supabase SQL Editor atau Supabase CLI sebelum mengaktifkan fitur Timeline (`0014`), Template Brief (`0014`), Komentar, Storage File, dan Preferensi Notifikasi (`0015`).

### 17.4 Pengujian Otomatis
- Unit test: `pnpm test` (Vitest)
- End-to-End test: `pnpm test:e2e` (Playwright, konfigurasi di `playwright.config.ts`)
