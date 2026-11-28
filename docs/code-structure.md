# Code Structure & Development Standards
## DinarKR Media Workspace

**Document Status:** Aligned Development Standard  
**Version:** 1.1 (Aligned)  
**Architecture:** Feature-Based Modular Monolith  
**Framework:** Next.js App Router  
**Language:** TypeScript  
**Backend:** Next.js Route Handlers  
**Database:** Supabase PostgreSQL  
**Deployment:** Vercel

---

# 1. Overview

Dokumen ini menetapkan standar struktur kode, organisasi modul, konvensi penamaan, dan aturan penulisan kode untuk pengembangan DinarKR Media Workspace.

Aplikasi menggunakan pendekatan **Feature-Based Modular Monolith**, yaitu seluruh aplikasi berada dalam satu codebase dan satu deployment, tetapi setiap fitur memiliki batas tanggung jawab dan struktur kode yang jelas.

Tujuan penerapan standar ini:

- Menjaga konsistensi struktur kode.
- Memisahkan UI, business logic, dan data access.
- Mempermudah maintenance dan debugging.
- Menghindari ketergantungan antarmodul yang tidak diperlukan.
- Mempermudah pengembangan fitur baru.
- Menjaga keamanan dan konsistensi akses data.
- Memungkinkan pengembangan oleh beberapa developer secara bersamaan.

Dokumen ini menjadi acuan wajib selama proses development.

# 2. Architectural Principles

## 2.1 Feature-Based Modular Monolith

Arsitektur utama menggunakan satu aplikasi Next.js dengan modul-modul yang dipisahkan berdasarkan domain fitur.

Setiap modul bertanggung jawab terhadap satu kelompok kebutuhan bisnis.

Contoh modul:

- Authentication
- Dashboard
- Projects
- Tasks
- Workflow
- Approvals
- Calendar
- Team
- Notifications
- Activity Logs

Setiap modul memiliki komponen, service, schema, dan type sesuai kebutuhan.

## 2.2 Core Principles

### Separation of Concerns

Setiap bagian kode hanya menangani tanggung jawabnya sendiri.

Contoh:
- Component menangani tampilan.
- Hook menangani interaksi dan state client.
- Service menangani business logic dan operasi data.
- API Route Handler menangani HTTP request dan response.
- Supabase menangani persistence dan database security.

### Single Responsibility

Satu file atau fungsi sebaiknya memiliki satu tanggung jawab utama.

Hindari membuat file yang menggabungkan banyak operasi berbeda.

### Reusability

Komponen, utility, dan fungsi umum harus dapat digunakan kembali apabila memiliki kebutuhan yang sama.

Namun, jangan memaksakan abstraksi untuk kode yang hanya digunakan satu kali dan belum memiliki pola berulang.

### Loose Coupling

Setiap feature harus memiliki ketergantungan seminimal mungkin terhadap feature lain.

Interaksi antarmodul dilakukan melalui public exports atau service yang memiliki kontrak jelas.

### Type Safety

Gunakan TypeScript untuk seluruh source code aplikasi.

Hindari penggunaan `any` kecuali benar-benar diperlukan dan memiliki alasan yang jelas.

### Security by Design

Semua operasi sensitif harus divalidasi di server dan dilindungi dengan authorization serta database RLS.

Frontend tidak boleh menjadi satu-satunya lapisan keamanan.

# 3. Project Directory Structure

Struktur direktori utama:

```text
dinar-media-workspace/
│
├── public/
│   ├── images/
│   ├── icons/
│   └── assets/
│
├── src/
│   │
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   │
│   │   ├── (workspace)/
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx
│   │   │   ├── projects/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [projectId]/
│   │   │   │       └── page.tsx
│   │   │   ├── tasks/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [taskId]/
│   │   │   │       └── page.tsx
│   │   │   ├── calendar/
│   │   │   │   └── page.tsx
│   │   │   ├── approvals/
│   │   │   │   └── page.tsx
│   │   │   ├── team/
│   │   │   │   └── page.tsx
│   │   │   └── settings/
│   │   │       └── page.tsx
│   │   │
│   │   ├── api/
│   │   │   ├── profile/
│   │   │   ├── projects/
│   │   │   ├── tasks/
│   │   │   ├── checklists/
│   │   │   ├── approvals/
│   │   │   ├── notifications/
│   │   │   ├── activity-logs/
│   │   │   └── dashboard/
│   │   │
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── error.tsx
│   │   ├── loading.tsx
│   │   └── not-found.tsx
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── navigation/
│   │   └── shared/
│   │
│   ├── features/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── workflow/
│   │   ├── approvals/
│   │   ├── calendar/
│   │   ├── team/
│   │   ├── notifications/
│   │   └── activity-logs/
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   ├── permissions/
│   │   ├── validations/
│   │   ├── utils/
│   │   ├── constants/
│   │   └── errors/
│   │
│   ├── hooks/
│   ├── types/
│   └── config/
│
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── config.toml
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── docs/
│
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

# 4. Directory Responsibilities

## 4.1 `src/app/`

Berfungsi sebagai routing dan application entry point Next.js.

Berisi:
- Pages.
- Layouts.
- Loading states.
- Error boundaries.
- API Route Handlers.

Aturan:
- Jangan menempatkan business logic kompleks di dalam `page.tsx`.
- Jangan menjadikan API Route Handler sebagai tempat seluruh proses bisnis.
- Gunakan feature module untuk mengambil data dan menjalankan operasi.
- Gunakan Server Components sebagai default.
- Gunakan Client Components hanya ketika membutuhkan interaktivitas browser.

## 4.2 `src/features/`

Merupakan lokasi utama seluruh fitur aplikasi.

Setiap folder mewakili satu domain bisnis.

Contoh struktur modul:

```text
features/
└── projects/
    ├── components/
    │   ├── project-card.tsx
    │   ├── project-table.tsx
    │   ├── project-form.tsx
    │   └── project-status-badge.tsx
    │
    ├── hooks/
    │   └── use-projects.ts
    │
    ├── services/
    │   └── project.service.ts
    │
    ├── schemas/
    │   └── project.schema.ts
    │
    ├── types/
    │   └── project.types.ts
    │
    └── index.ts
```

Tidak semua folder harus dibuat untuk setiap modul. Tambahkan folder hanya jika memang diperlukan.

## 4.3 `src/components/`

Berisi komponen UI yang digunakan lintas fitur.

Pembagian:

| Folder | Responsibility |
|---|---|
| `ui/` | Primitive UI seperti Button, Input, Dialog |
| `layout/` | Sidebar, Header, Workspace Layout |
| `navigation/` | Navigasi dan menu |
| `shared/` | Komponen umum lintas fitur |

Komponen yang hanya digunakan oleh satu feature sebaiknya tetap berada di dalam feature tersebut.

Jangan memindahkan seluruh komponen ke folder global hanya karena ingin terlihat rapi.

## 4.4 `src/lib/`

Berisi infrastruktur dan utility bersama.

| Folder | Responsibility |
|---|---|
| `supabase/` | Supabase client dan server configuration |
| `permissions/` | Helper authorization |
| `validations/` | Schema umum |
| `utils/` | Utility functions |
| `constants/` | Konstanta aplikasi |
| `errors/` | Standard application errors |

## 4.5 `src/hooks/`

Berisi global hooks yang digunakan lintas fitur.

Hook yang hanya digunakan dalam satu modul harus disimpan di dalam `features/{feature}/hooks/`.

## 4.6 `src/types/`

Berisi tipe data global yang tidak dimiliki oleh satu feature tertentu.

Contoh:
- API response.
- Pagination.
- Shared application types.

Type yang spesifik terhadap Project atau Task tetap disimpan di dalam feature masing-masing.

## 4.7 `supabase/`

Berisi seluruh konfigurasi dan perubahan database.

```text
supabase/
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
├── seed.sql
└── config.toml
```

Setiap perubahan schema database harus disimpan sebagai migration dan masuk ke version control.

Hindari perubahan database production secara manual tanpa migration yang terdokumentasi.

# 5. Feature Module Standards

## 5.1 Module Structure

Setiap feature menggunakan struktur yang konsisten:

| Directory | Purpose |
|---|---|
| `components/` | Feature-specific UI |
| `hooks/` | Client-side hooks |
| `services/` | Business logic and data operations |
| `schemas/` | Input validation |
| `types/` | Feature-specific TypeScript types |
| `index.ts` | Public module exports |

## 5.2 Module Ownership

Setiap feature bertanggung jawab atas domainnya sendiri.

Contoh:

**Projects**
- Project creation.
- Project update.
- Project archive.
- Project listing.

**Tasks**
- Task creation.
- Task update.
- Task assignment.
- Task listing.

**Workflow**
- Start production.
- Submit for review.
- Request revision.
- Resubmit.
- Status transition validation.

**Approvals**
- Review records.
- Approval decisions.
- QC feedback.

Hindari membuat dua modul memiliki fungsi yang sama.

## 5.3 Cross-Feature Communication

Feature tidak boleh mengakses implementasi internal feature lain secara sembarangan.

Gunakan public exports.

Contoh:

```typescript
import { getProjectById } from "@/features/projects";
```

Hindari:

```typescript
import { getProjectById } from
  "@/features/projects/services/project.service";
```

Import internal diperbolehkan hanya ketika ada alasan teknis yang jelas dan batas modul tetap terjaga.

Untuk operasi yang melibatkan beberapa domain, gunakan application service yang bertanggung jawab mengoordinasikan proses tersebut.

# 6. Application Layer and Business Logic

Business logic harus berada di service atau use-case layer, bukan di komponen UI.

Contoh:

```text
features/
└── workflow/
    └── services/
        ├── workflow.service.ts
        ├── submit-review.service.ts
        ├── request-revision.service.ts
        └── approve-task.service.ts
```

Setiap service harus:
- Memiliki tujuan yang jelas.
- Memvalidasi input yang relevan.
- Memastikan authorization dilakukan.
- Mengelola operasi data yang dibutuhkan.
- Menangani error secara konsisten.
- Tidak bergantung pada tampilan UI.

Operasi yang mengubah beberapa tabel sekaligus harus menggunakan transaksi database atau PostgreSQL RPC agar perubahan berlangsung atomik.

Contoh: approval harus mengubah status task, menyimpan review, memperbarui status history, dan mencatat aktivitas secara konsisten.

# 7. API Route Handler Standards

API menggunakan Next.js Route Handlers.

Struktur:

```text
src/app/api/
└── tasks/
    └── [taskId]/
        ├── route.ts
        ├── assignments/
        │   ├── route.ts
        │   └── [userId]/
        │       └── route.ts
        ├── start/
        │   └── route.ts
        ├── submit-review/
        │   └── route.ts
        ├── request-revision/
        │   └── route.ts
        ├── resubmit/
        │   └── route.ts
        ├── approve/
        │   └── route.ts
        ├── ready-to-publish/
        │   └── route.ts
        ├── complete/
        │   └── route.ts
        └── cancel/
            └── route.ts
```

## 7.1 Route Handler Responsibilities

Route Handler hanya bertanggung jawab untuk:

1. Menerima HTTP request.
2. Memvalidasi session.
3. Memvalidasi request input.
4. Memanggil service yang sesuai.
5. Mengembalikan HTTP response.
6. Menangani error pada batas API.

Hindari menempatkan query kompleks dan business logic panjang langsung di `route.ts`.

## 7.2 API Example

Ilustrasi struktur implementasi:

```typescript
export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const body = await request.json();

    const result = await submitTaskForReview({
      taskId,
      input: body,
    });

    return Response.json(
      { data: result },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
```

Contoh tersebut merupakan ilustrasi. Implementasi final harus memasukkan validasi session, authorization, dan schema validation sebelum operasi dijalankan.

## 7.3 HTTP Standards

| Method | Purpose |
|---|---|
| GET | Retrieve data |
| POST | Create data or execute action |
| PATCH | Update partial data |
| PUT | Replace resource when appropriate |
| DELETE | Delete or archive resource |

Gunakan dedicated action endpoint untuk operasi workflow yang memiliki aturan bisnis khusus.

Jangan membiarkan frontend mengirim status task sembarang melalui PATCH umum.

# 8. Supabase Integration Standards

## 8.1 Client Separation

Pisahkan Supabase client berdasarkan konteks penggunaan.

```text
lib/
└── supabase/
    ├── client.ts
    ├── server.ts
    ├── middleware.ts
    └── admin.ts
```

Tanggung jawab:

| File | Purpose |
|---|---|
| `client.ts` | Browser Supabase client |
| `server.ts` | Server-side Supabase client |
| `middleware.ts` | Session refresh integration sesuai setup Next.js |
| `admin.ts` | Privileged server-only client |

Admin client tidak boleh diimpor ke Client Components.

## 8.2 Database Access

- Gunakan Supabase client untuk operasi database yang sesuai.
- Gunakan server-side data access untuk data sensitif.
- Gunakan RLS sebagai perlindungan database.
- Jangan menulis SQL mentah dengan menggabungkan input pengguna.
- Gunakan database transaction atau RPC untuk operasi multi-tabel yang harus atomik.
- Hindari query berulang yang tidak diperlukan.

## 8.3 Generated Database Types

Gunakan generated TypeScript types dari Supabase untuk menjaga konsistensi antara schema database dan aplikasi.

Simpan di lokasi yang konsisten, misalnya:

```text
src/types/database.types.ts
```

Setiap perubahan database yang berdampak pada tipe harus diikuti pembaruan generated types.

Jangan mendefinisikan ulang tipe database yang sama secara manual di banyak modul.

# 9. Coding Conventions

## 9.1 File Naming

Gunakan `kebab-case` untuk nama file.

Contoh:

```text
project-card.tsx
task-form.tsx
task.service.ts
task.schema.ts
use-tasks.ts
```

Hindari:

```text
ProjectCard.tsx
taskForm.tsx
TaskService.ts
```

## 9.2 Component Naming

Gunakan PascalCase untuk React Components.

```typescript
export function ProjectCard() {
  return <div>Project Card</div>;
}
```

## 9.3 Function Naming

Gunakan camelCase untuk function dan variable.

```typescript
function getProjectById() {}

const isProjectActive = true;
```

## 9.4 Constant Naming

Gunakan UPPER_SNAKE_CASE untuk konstanta global.

```typescript
export const MAX_PAGE_SIZE = 100;

export const TASK_STATUSES = [
  "brief",
  "in_production",
  "in_review",
  "revision",
  "approved",
  "ready_to_publish",
  "completed",
  "cancelled",
] as const;

export const TASK_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;
```

## 9.5 Type and Interface Naming

Gunakan PascalCase.

```typescript
export interface Project {
  id: string;
  name: string;
  description: string | null;
}

export type ProjectStatus =
  | "planning"
  | "active"
  | "completed"
  | "archived";
```

Gunakan `type` untuk union dan komposisi tipe, serta `interface` untuk bentuk objek jika sesuai. Jangan menggunakan prefix `I` pada interface.

# 10. TypeScript Standards

1. Hindari `any`.
2. Gunakan tipe eksplisit pada boundary aplikasi.
3. Gunakan generated database types.
4. Gunakan union types untuk status dan role.
5. Hindari type assertion tanpa alasan.
6. Hindari duplikasi definisi tipe.
7. Tangani kemungkinan nilai `null` dan `undefined`.

Contoh:

```typescript
export type UserRole =
  | "head_of_media"
  | "creative";

export type TaskStatus =
  | "brief"
  | "in_production"
  | "in_review"
  | "revision"
  | "approved"
  | "ready_to_publish"
  | "completed"
  | "cancelled";
```

# 11. Validation Standards

Gunakan Zod untuk validasi input.

Setiap feature memiliki schema sendiri.

Contoh:

```text
features/
└── tasks/
    └── schemas/
        └── task.schema.ts
```

Contoh schema:

```typescript
import { z } from "zod";

export const createTaskSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().min(3).max(200),
  description: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  start_date: z.string().date().optional(),
  due_date: z.string().datetime().optional(),
  publish_at: z.string().datetime().optional(),
  assignee_ids: z.array(z.string().uuid()).optional(),
  primary_assignee_id: z.string().uuid().optional(),
});

export type CreateTaskInput =
  z.infer<typeof createTaskSchema>;
```

Validasi wajib dilakukan di server walaupun frontend sudah melakukan validasi.

# 12. React and Next.js Standards

## 12.1 Server Components First

Gunakan Server Components sebagai default.

Keuntungan:
- Mengurangi JavaScript yang dikirim ke browser.
- Mempermudah server-side data fetching.
- Membatasi eksposur data sensitif.
- Mendukung rendering yang efisien.

## 12.2 Client Components

Gunakan `"use client"` hanya jika diperlukan untuk:
- React state.
- Event handlers.
- Browser APIs.
- Interactive forms.
- Client-side hooks.
- Realtime subscriptions.

Jangan menjadikan seluruh halaman sebagai Client Component tanpa kebutuhan.

## 12.3 Component Responsibility

Komponen harus fokus pada tampilan dan interaksi.

Hindari:
- Query database langsung dari komponen presentational.
- Business logic yang kompleks.
- Permission check yang hanya dilakukan di frontend.
- Komponen yang terlalu besar dan menangani banyak kebutuhan berbeda.

## 12.4 Data Fetching

Utamakan server-side data fetching untuk initial page data.

Gunakan client-side fetching apabila membutuhkan:
- Interaksi dinamis.
- Mutation.
- Cache dan refetch.
- Optimistic updates.
- Realtime updates.

Gunakan TanStack Query secara selektif, bukan untuk menggantikan semua kemampuan Server Components.

# 13. State Management Standards

Tidak semua state membutuhkan global state management.

Pembagian:

| State Type | Recommended Approach |
|---|---|
| Local UI state | React useState |
| Form state | React Hook Form |
| URL filters | URL search parameters |
| Server data | Server Components / TanStack Query |
| Realtime data | Supabase Realtime |
| Shared client state | Context or lightweight store when necessary |

Jangan menyimpan data yang sama di banyak tempat tanpa alasan.

# 14. Error Handling Standards

Gunakan format error yang konsisten.

Contoh:

```typescript
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = "AppError";
  }
}
```

Kategori error:
- `UNAUTHORIZED`
- `FORBIDDEN`
- `NOT_FOUND`
- `VALIDATION_ERROR`
- `WORKFLOW_CONFLICT`
- `DATABASE_ERROR`
- `INTERNAL_SERVER_ERROR`

Ketentuan:
- Jangan menampilkan stack trace kepada pengguna.
- Catat error teknis di server dengan informasi yang aman.
- Jangan mencatat password, token, atau secret.
- Berikan pesan error yang mudah dipahami pengguna.
- Gunakan HTTP status code yang sesuai.

# 15. Code Quality Standards

Gunakan standar berikut:

| Tool | Purpose |
|---|---|
| ESLint | Static code analysis |
| Prettier | Code formatting |
| TypeScript | Type checking |
| Zod | Runtime validation |
| Vitest | Unit and integration testing |
| Playwright | End-to-end testing |

Sebelum pull request:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Pastikan `package.json` mendefinisikan script `"typecheck": "tsc --noEmit"` agar konsisten dengan CI/CD di [deployment.md](./deployment.md).

Semua pemeriksaan wajib lolos sebelum perubahan digabungkan ke branch utama.

# 16. Testing Standards

## 16.1 Unit Tests

Menguji fungsi dan business logic secara terisolasi.

Contoh:
- Workflow transition validation.
- Permission helper.
- Input validation.
- Utility functions.

## 16.2 Integration Tests

Menguji interaksi antarkomponen backend.

Contoh:
- Task creation.
- Assignment.
- Submit for QC.
- Approval transaction.
- Notification generation.

## 16.3 End-to-End Tests

Menguji alur pengguna secara menyeluruh.

Contoh:

**Creative Flow**
1. Login.
2. Membuka task.
3. Memulai produksi.
4. Mengirim hasil untuk QC.
5. Memperbaiki revisi.
6. Mengirim ulang hasil.

**Head of Media Flow**
1. Login.
2. Membuka approval queue.
3. Melakukan review.
4. Meminta revisi atau memberikan approval.
5. Mengubah status menjadi siap publikasi.
6. Menyelesaikan task.

Pengujian wajib mencakup skenario negatif, terutama ketika Creative mencoba melakukan approval.

# 17. Git and Branching Standards

Gunakan branching strategy:

```text
main
  └── develop
       ├── feature/authentication
       ├── feature/project-management
       ├── feature/task-management
       ├── feature/approval-workflow
       └── fix/task-status-validation
```

Aturan:
- `main` merupakan branch production.
- `develop` merupakan branch integrasi development.
- `feature/*` untuk pengembangan fitur.
- `fix/*` untuk perbaikan bug.
- `hotfix/*` untuk perbaikan mendesak production.

Setiap perubahan harus melalui Pull Request.

Hindari commit langsung ke `main`.

## 17.1 Commit Convention

Gunakan Conventional Commits.

Contoh:

```text
feat: add project management module
feat: implement task assignment
fix: correct approval permission validation
refactor: separate workflow service
docs: update API documentation
test: add task workflow tests
chore: update dependencies
```

# 18. Code Review Standards

Setiap Pull Request harus diperiksa berdasarkan:

- Struktur folder sesuai standar.
- Tidak ada duplikasi business logic.
- Tidak ada secret di source code.
- Authorization dilakukan di server.
- Input divalidasi.
- Database migration disertakan jika diperlukan.
- Error handling konsisten.
- Test ditambahkan untuk logic penting.
- Tidak merusak feature lain.

Pull Request harus memiliki deskripsi yang menjelaskan:
1. Tujuan perubahan.
2. Modul yang terdampak.
3. Perubahan database jika ada.
4. Cara pengujian.
5. Screenshot jika perubahan UI.

# 19. Development Rules

Aturan wajib selama development:

1. Jangan mencampur seluruh kode ke dalam satu folder.
2. Jangan menaruh business logic kompleks di `page.tsx`.
3. Jangan menaruh seluruh operasi database di API Route Handler.
4. Jangan membuat satu file dengan tanggung jawab terlalu banyak.
5. Jangan mengakses file internal feature lain tanpa melalui public interface jika batas modul sudah ditetapkan.
6. Jangan membuat abstraksi berlebihan untuk fitur sederhana.
7. Jangan melakukan query database langsung dari presentational components.
8. Jangan mengandalkan frontend untuk authorization.
9. Jangan mengubah schema production tanpa migration.
10. Jangan menggunakan `any` secara sembarangan.
11. Jangan menyimpan credential atau secret dalam source code.
12. Jangan melakukan approval melalui jalur yang tidak divalidasi.
13. Jangan menambahkan dependency tanpa alasan yang jelas.
14. Jangan membuat global state jika local state sudah cukup.
15. Setiap fitur baru harus mengikuti struktur modul yang sama.

# 20. Feature Development Workflow

Setiap fitur baru mengikuti proses:

1. Identifikasi kebutuhan bisnis.
2. Tentukan domain atau feature yang bertanggung jawab.
3. Tentukan database schema dan migration jika diperlukan.
4. Buat validation schema.
5. Buat service dan business logic.
6. Buat API Route Handler jika diperlukan.
7. Buat UI components.
8. Integrasikan dengan halaman.
9. Implementasikan permission dan RLS.
10. Tambahkan unit, integration, atau E2E tests sesuai kebutuhan.
11. Jalankan lint, typecheck, test, dan build.
12. Buat Pull Request dan lakukan review.

# 21. Definition of Done

Sebuah fitur dianggap selesai apabila:

- [ ] Struktur kode sesuai standar.
- [ ] UI berjalan sesuai kebutuhan.
- [ ] Business logic terpisah dari UI.
- [ ] API berjalan dengan benar jika diperlukan.
- [ ] Input validation diterapkan.
- [ ] Authentication dan authorization diterapkan.
- [ ] RLS sesuai kebutuhan.
- [ ] Database migration tersedia jika ada perubahan schema.
- [ ] Error handling diterapkan.
- [ ] Test penting berhasil.
- [ ] Tidak ada TypeScript atau lint error.
- [ ] Production build berhasil.
- [ ] Dokumentasi diperbarui jika ada perubahan kontrak atau arsitektur.

---

# 22. Final Architecture Decision

DinarKR Media Workspace menggunakan:

**Feature-Based Modular Monolith with Lightweight Clean Architecture.**

Ketentuan utamanya:

- Satu repository Next.js.
- Satu aplikasi utama.
- Satu deployment serverless di Vercel.
- Supabase sebagai database dan authentication provider.
- Modul dipisahkan berdasarkan domain fitur.
- Business logic berada di service layer.
- UI dipisahkan dari operasi data.
- API Route Handlers bertindak sebagai HTTP boundary.
- Database RLS menjadi bagian dari sistem authorization.

Arsitektur ini dipilih untuk menjaga keseimbangan antara maintainability, development speed, security, dan scalability.

**Document Status:** Aligned Development Standard

Dokumen ini menjadi pedoman teknis bagi seluruh developer yang mengembangkan DinarKR Media Workspace.
