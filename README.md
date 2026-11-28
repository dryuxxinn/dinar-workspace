# DinarKR Media Workspace

Sistem manajemen operasional internal tim media DinarKR berbasis **Next.js App Router**, **TypeScript**, **Supabase (PostgreSQL, Auth, RLS, Realtime)**, dan **Vercel Serverless**.

## Arsitektur

- **Pola:** Feature-Based Modular Monolith (`src/features/`)
- **Database:** 10 tabel MVP di PostgreSQL + RLS *scoped* + fungsi RPC workflow atomik (`supabase/migrations/`)
- **Keamanan:** Supabase Auth (SSR cookies), validasi role server-side (`head_of_media` dan `creative`), RLS di seluruh tabel, dan validasi input Zod.

## Menjalankan Secara Lokal

1. Instal dependensi:

```bash
pnpm install --frozen-lockfile
```

2. Salin `.env.example` menjadi `.env.local` dan isi kredensial Supabase:

```bash
cp .env.example .env.local
```

3. Terapkan 12 migrasi SQL di folder `supabase/migrations/` ke project Supabase Anda (melalui Supabase CLI `supabase db push` atau SQL Editor).

4. Buat akun pengguna di Supabase Auth dan tambahkan profil pasangannya pada tabel `public.profiles` (lihat template di `supabase/seed.sql`).

5. Jalankan aplikasi:

```bash
pnpm dev
```

## Pemeriksaan Kualitas Kode

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Dokumentasi Sistem

Seluruh spesifikasi terselaraskan (v1.1) berada pada folder `docs/`:
- `docs/system-doc.md`
- `docs/user-flow.md`
- `docs/database-schema.md`
- `docs/api-documentation.md`
- `docs/code-structure.md`
- `docs/security.md`
- `docs/deployment.md`
