/**
 * OpenAPI 3.0.3 specification for DinarKR Media Workspace REST API.
 * Covers all 48 route handlers aligned with Zod schemas and RBAC rules.
 */

const uuidParam = (name: string, description: string) => ({
  name,
  in: "path" as const,
  required: true,
  description,
  schema: {
    type: "string",
    format: "uuid",
    example: "00000000-0000-4000-8000-000000000001",
  },
});

const paginationParams = [
  {
    name: "page",
    in: "query" as const,
    schema: { type: "integer", minimum: 1, default: 1 },
    description: "Nomor halaman (mulai dari 1).",
  },
  {
    name: "limit",
    in: "query" as const,
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
    description: "Jumlah item per halaman (maksimal 100).",
  },
];

const jsonBody = (schema: Record<string, unknown>, required = true) => ({
  required,
  content: {
    "application/json": {
      schema,
    },
  },
});

const standardResponses = (okCode = "200", okDescription = "Berhasil") => ({
  [okCode]: {
    description: okDescription,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/SuccessEnvelope" },
      },
    },
  },
  "401": { $ref: "#/components/responses/UnauthorizedError" },
  "403": { $ref: "#/components/responses/ForbiddenError" },
  "422": { $ref: "#/components/responses/ValidationError" },
});

export function buildOpenApiSpec(serverUrl?: string) {
  return {
    openapi: "3.0.3",
    info: {
      title: "DinarKR Media Workspace API",
      version: "1.2.0",
      description:
        "Dokumentasi REST API interaktif untuk pengujian manual seluruh endpoint DinarKR Media Workspace. Endpoint workspace memakai sesi cookie login Supabase SSR yang aktif di browser ini, sedangkan endpoint cron memakai Bearer CRON_SECRET.",
    },
    servers: [
      {
        url: serverUrl || "/",
        description: "Instance Workspace Aktif",
      },
    ],
    tags: [
      { name: "Dashboard & Profile", description: "Ringkasan operasional dan profil akun aktif." },
      { name: "Projects", description: "Manajemen proyek & campaign media." },
      { name: "Tasks", description: "CRUD dan daftar tugas produksi." },
      { name: "Workflow & QC", description: "Transisi status produksi, antrean Approval & QC, serta riwayat review." },
      { name: "Assignments, Checklists & Resources", description: "Multi-PIC, PIC utama, checklist teknis, dan tautan Google Drive / referensi." },
      { name: "Comments & Storage Files", description: "Diskusi komentar tugas dan unggahan file privat Supabase Storage." },
      { name: "Timeline & Brief Templates", description: "Linimasa produksi, dependensi tugas, dan template brief standar." },
      { name: "Assets", description: "Repositori tautan Google Drive aset produksi workspace." },
      { name: "Team Management", description: "Pengelolaan akun anggota, role, status aktif, dan ubah password (Head of Media)." },
      { name: "Notifications & Activity Logs", description: "Notifikasi in-app, preferensi email Resend, uji coba email, dan audit trail." },
      { name: "Cron & Automation", description: "Endpoint terjadwal Vercel Cron dengan otorisasi Bearer CRON_SECRET." },
    ],
    components: {
      securitySchemes: {
        SessionCookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "sb-access-token",
          description:
            "Otomatis menggunakan sesi cookie browser Supabase SSR saat Anda sudah login ke workspace.",
        },
        BearerCronAuth: {
          type: "http",
          scheme: "bearer",
          description: "Token CRON_SECRET khusus untuk endpoint /api/cron/deadline-reminders.",
        },
      },
      schemas: {
        SuccessEnvelope: {
          type: "object",
          properties: {
            data: { description: "Payload hasil operasi." },
            meta: {
              type: "object",
              properties: {
                message: { type: "string" },
              },
            },
            pagination: {
              type: "object",
              properties: {
                page: { type: "integer" },
                limit: { type: "integer" },
                total: { type: "integer" },
                total_pages: { type: "integer" },
              },
            },
          },
        },
        ErrorEnvelope: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: {
                  type: "string",
                  enum: [
                    "UNAUTHORIZED",
                    "FORBIDDEN",
                    "NOT_FOUND",
                    "VALIDATION_ERROR",
                    "WORKFLOW_CONFLICT",
                    "RATE_LIMITED",
                    "DATABASE_ERROR",
                    "SERVICE_UNAVAILABLE",
                    "INTERNAL_SERVER_ERROR",
                  ],
                },
                message: { type: "string" },
              },
            },
          },
        },
        TaskStatus: {
          type: "string",
          enum: [
            "brief",
            "in_production",
            "in_review",
            "management_review",
            "revision",
            "approved",
            "ready_to_publish",
            "completed",
            "cancelled",
          ],
        },
        TaskPriority: {
          type: "string",
          enum: ["low", "medium", "high", "urgent"],
        },
        ProjectStatus: {
          type: "string",
          enum: ["planning", "active", "completed", "archived"],
        },
        UserRole: {
          type: "string",
          enum: ["head_of_media", "creative", "marketing"],
        },
      },
      responses: {
        UnauthorizedError: {
          description: "401 Unauthorized (belum login atau token tidak valid).",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorEnvelope" },
            },
          },
        },
        ForbiddenError: {
          description: "403 Forbidden (role tidak memiliki izin atau tugas di luar cakupan PIC).",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorEnvelope" },
            },
          },
        },
        ValidationError: {
          description: "422 Validation Error (input tidak sesuai skema Zod).",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorEnvelope" },
            },
          },
        },
      },
    },
    security: [{ SessionCookieAuth: [] }],
    paths: {
      // 1. Dashboard & Profile
      "/api/auth/forgot-password": {
        post: {
          tags: ["Dashboard & Profile"],
          summary: "Kirim tautan pemulihan password ke email terdaftar",
          description: "Akses: Publik (rate-limited). Menggunakan Supabase Admin generateLink + Resend email delivery dengan fallback Supabase Auth SMTP. Tidak membocorkan status keberadaan akun.",
          security: [],
          requestBody: jsonBody({
            type: "object",
            required: ["email"],
            properties: {
              email: { type: "string", format: "email", example: "anggota@qncreativehub.com" },
            },
          }),
          responses: standardResponses("200", "Permintaan pemulihan diproses."),
        },
      },
      "/api/dashboard": {
        get: {
          tags: ["Dashboard & Profile"],
          summary: "Ambil ringkasan metrik dashboard",
          description: "Akses: Authenticated. Mengembalikan KPI produksi, deadline mendatang, dan beban tim sesuai role.",
          responses: standardResponses("200", "Ringkasan dashboard."),
        },
      },
      "/api/profile": {
        get: {
          tags: ["Dashboard & Profile"],
          summary: "Ambil profil akun yang sedang login",
          description: "Akses: Authenticated.",
          responses: standardResponses("200", "Profil pengguna."),
        },
        patch: {
          tags: ["Dashboard & Profile"],
          summary: "Perbarui nama atau avatar profil sendiri",
          description: "Akses: Authenticated. Role tidak dapat diubah melalui endpoint ini.",
          requestBody: jsonBody({
            type: "object",
            properties: {
              full_name: { type: "string", minLength: 2, maxLength: 150, example: "DinarKR" },
              avatar_url: { type: "string", format: "uri", nullable: true, example: null },
            },
          }),
          responses: standardResponses("200", "Profil diperbarui."),
        },
      },
      "/api/profile/avatar": {
        post: {
          tags: ["Dashboard & Profile"],
          summary: "Unggah foto profil langsung ke Supabase Storage (PNG/JPG/WEBP, maks. 2 MB)",
          description: "Akses: Authenticated. Format multipart/form-data dengan field 'file'. Menyimpan ke bucket 'profile-avatars/<userId>/' dan otomatis memperbarui profiles.avatar_url. Rate-limited.",
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["file"],
                  properties: {
                    file: {
                      type: "string",
                      format: "binary",
                      description: "File gambar foto profil PNG, JPG, atau WEBP (maks. 2 MB).",
                    },
                  },
                },
              },
            },
          },
          responses: standardResponses("200", "Foto profil berhasil diunggah."),
        },
        delete: {
          tags: ["Dashboard & Profile"],
          summary: "Hapus foto profil dari Supabase Storage dan kembali ke avatar inisial",
          description: "Akses: Authenticated. Rate-limited.",
          responses: standardResponses("200", "Foto profil dihapus."),
        },
      },
      "/api/workspace-settings": {
        get: {
          tags: ["Dashboard & Profile"],
          summary: "Ambil identitas & pengaturan visibilitas workspace",
          description: "Akses: Publik/Authenticated. Mengembalikan nama, subjudul, tagline, label tim, URL logo, serta status allow_cross_team_task_visibility.",
          responses: standardResponses("200", "Pengaturan workspace."),
        },
        patch: {
          tags: ["Dashboard & Profile"],
          summary: "Ubah identitas workspace dan/atau aturan visibilitas lintas tim",
          description: "Akses: Head of Media. Dapat mengirim seluruh field identitas workspace, atau cukup { allow_cross_team_task_visibility: true/false } untuk mengatur visibilitas tugas, proyek, dan campaign antar-anggota. Rate-limited.",
          requestBody: jsonBody({
            type: "object",
            properties: {
              workspace_name: { type: "string", example: "DinarKR" },
              workspace_subtitle: { type: "string", example: "Media Workspace" },
              tagline: { type: "string", example: "One Heart Greater Impact" },
              team_hub_label: { type: "string", example: "Media" },
              allow_cross_team_task_visibility: {
                type: "boolean",
                example: true,
                description: "Jika true, seluruh anggota aktif dapat melihat semua tugas, proyek, dan campaign rekan tim dalam mode hanya lihat (read-only).",
              },
            },
          }),
          responses: standardResponses("200", "Pengaturan workspace diperbarui."),
        },
      },
      "/api/workspace-settings/logo": {
        post: {
          tags: ["Dashboard & Profile"],
          summary: "Unggah logo resmi workspace (PNG/JPG/WEBP/SVG, maks. 2 MB)",
          description: "Akses: Head of Media. Format multipart/form-data dengan field 'file'. Rate-limited.",
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["file"],
                  properties: {
                    file: { type: "string", format: "binary", description: "File gambar logo (maks. 2 MB)." },
                  },
                },
              },
            },
          },
          responses: standardResponses("200", "Logo berhasil diunggah."),
        },
        delete: {
          tags: ["Dashboard & Profile"],
          summary: "Hapus logo kustom dan kembali ke monogram default",
          description: "Akses: Head of Media. Rate-limited.",
          responses: standardResponses("200", "Logo dihapus."),
        },
      },

      // 2. Projects
      "/api/projects": {
        get: {
          tags: ["Projects"],
          summary: "Daftar proyek (scoped per role)",
          description: "Akses: Authenticated. Head of Media melihat semua proyek; Creative hanya proyek yang memiliki tugas untuk dirinya.",
          parameters: [
            ...paginationParams,
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "status", in: "query", schema: { $ref: "#/components/schemas/ProjectStatus" } },
          ],
          responses: standardResponses("200", "Daftar proyek."),
        },
        post: {
          tags: ["Projects"],
          summary: "Buat proyek / campaign baru",
          description: "Akses: Head of Media.",
          requestBody: jsonBody({
            type: "object",
            required: ["name"],
            properties: {
              name: { type: "string", minLength: 3, example: "Campaign Ramadan DinarKR" },
              description: { type: "string", nullable: true, example: "Produksi konten rutin dan highlight acara." },
              status: { $ref: "#/components/schemas/ProjectStatus", default: "active" },
              start_date: { type: "string", format: "date", nullable: true, example: "2026-12-01" },
              end_date: { type: "string", format: "date", nullable: true, example: "2026-12-30" },
            },
          }),
          responses: standardResponses("201", "Proyek dibuat."),
        },
      },
      "/api/projects/{projectId}": {
        get: {
          tags: ["Projects"],
          summary: "Detail proyek beserta daftar tugasnya",
          description: "Akses: Scoped (Head / PIC pada proyek).",
          parameters: [uuidParam("projectId", "UUID proyek")],
          responses: standardResponses("200", "Detail proyek."),
        },
        patch: {
          tags: ["Projects"],
          summary: "Perbarui detail proyek",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("projectId", "UUID proyek")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              name: { type: "string", example: "Campaign Ramadan DinarKR (Rev 2)" },
              description: { type: "string", nullable: true },
              status: { type: "string", enum: ["planning", "active", "completed"] },
              start_date: { type: "string", format: "date", nullable: true },
              end_date: { type: "string", format: "date", nullable: true },
            },
          }),
          responses: standardResponses("200", "Proyek diperbarui."),
        },
      },
      "/api/projects/{projectId}/archive": {
        post: {
          tags: ["Projects"],
          summary: "Arsipkan proyek (soft archive)",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("projectId", "UUID proyek")],
          responses: standardResponses("200", "Proyek diarsipkan."),
        },
      },
      "/api/projects/{projectId}/reopen": {
        post: {
          tags: ["Projects"],
          summary: "Mulai kembali proyek yang sudah selesai atau diarsipkan",
          description: "Akses: Head of Media. Mengubah status proyek kembali ke active dan mengosongkan archived_at. Rate-limited.",
          parameters: [uuidParam("projectId", "UUID proyek")],
          responses: standardResponses("200", "Proyek dimulai kembali."),
        },
      },

      // 3. Tasks
      "/api/tasks": {
        get: {
          tags: ["Tasks"],
          summary: "Daftar tugas produksi dengan filter",
          description: "Akses: Scoped (Head melihat semua; Creative hanya tugas yang ditugaskan padanya). Gunakan project_id=request untuk memfilter tugas Request (di luar proyek).",
          parameters: [
            ...paginationParams,
            { name: "project_id", in: "query", schema: { type: "string" }, description: "UUID proyek atau 'request' untuk tugas di luar proyek." },
            { name: "status", in: "query", schema: { $ref: "#/components/schemas/TaskStatus" } },
            { name: "priority", in: "query", schema: { $ref: "#/components/schemas/TaskPriority" } },
            { name: "assignee_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "due_date_from", in: "query", schema: { type: "string", format: "date" } },
            { name: "due_date_to", in: "query", schema: { type: "string", format: "date" } },
            { name: "search", in: "query", schema: { type: "string" } },
          ],
          responses: standardResponses("200", "Daftar tugas."),
        },
        post: {
          tags: ["Tasks"],
          summary: "Buat tugas produksi baru atau tugas Request (atomik beserta PIC)",
          description: "Akses: Head of Media & Tim Kreatif aktif. Kosongkan project_id untuk membuat tugas Request (di luar proyek) dengan custom_project_label opsional. Jika dibuat oleh Tim Kreatif, pembuat otomatis menjadi PIC Utama dan Head of Media menerima notifikasi. Rate-limited.",
          requestBody: jsonBody({
            type: "object",
            required: ["title"],
            properties: {
              project_id: { type: "string", format: "uuid", nullable: true, description: "UUID proyek resmi, atau null/kosong untuk tugas Request (di luar proyek)." },
              custom_project_label: { type: "string", maxLength: 150, nullable: true, example: "Divisi HRD", description: "Asal request / keterangan proyek opsional saat project_id kosong." },
              title: { type: "string", minLength: 3, example: "Poster Ucapan HUT Perusahaan" },
              description: { type: "string", nullable: true, example: "Rasio 4:5 untuk Instagram dan WA Blast." },
              priority: { $ref: "#/components/schemas/TaskPriority", default: "medium" },
              start_date: { type: "string", format: "date", nullable: true, example: "2026-12-01" },
              due_date: { type: "string", format: "date-time", nullable: true, example: "2026-12-05T10:00:00Z" },
              publish_at: { type: "string", format: "date-time", nullable: true, example: "2026-12-06T03:00:00Z" },
              assignee_ids: { type: "array", items: { type: "string", format: "uuid" }, description: "Hanya berlaku untuk Head of Media; Tim Kreatif otomatis menugaskan dirinya sendiri." },
              primary_assignee_id: { type: "string", format: "uuid", nullable: true },
            },
          }),
          responses: standardResponses("201", "Tugas dibuat."),
        },
      },
      "/api/tasks/{taskId}": {
        get: {
          tags: ["Tasks"],
          summary: "Detail lengkap tugas (PIC, checklist, resource, komentar, file, review, riwayat)",
          description: "Akses: Scoped (Head / PIC tugas).",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Detail tugas."),
        },
        patch: {
          tags: ["Tasks"],
          summary: "Ubah detail & jadwal tugas (status workflow dikunci di endpoint aksi)",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              title: { type: "string", example: "Reels Highlight Pembukaan (Updated)" },
              description: { type: "string", nullable: true },
              priority: { $ref: "#/components/schemas/TaskPriority" },
              start_date: { type: "string", format: "date", nullable: true },
              due_date: { type: "string", format: "date-time", nullable: true },
              publish_at: { type: "string", format: "date-time", nullable: true },
            },
          }),
          responses: standardResponses("200", "Tugas diperbarui."),
        },
        delete: {
          tags: ["Tasks"],
          summary: "Arsipkan tugas (soft archive)",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Tugas diarsipkan."),
        },
      },

      // 4. Workflow & QC
      "/api/approvals": {
        get: {
          tags: ["Workflow & QC"],
          summary: "Daftar antrean Approval & QC (status in_review dan management_review)",
          description: "Akses: Head of Media.",
          parameters: paginationParams,
          responses: standardResponses("200", "Antrean QC."),
        },
      },
      "/api/tasks/{taskId}/start": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Mulai produksi (brief -> in_production)",
          description: "Akses: PIC tugas atau Head of Media. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({ type: "object", properties: { note: { type: "string" } } }, false),
          responses: standardResponses("200", "Produksi dimulai."),
        },
      },
      "/api/tasks/{taskId}/submit-review": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Kirim materi untuk QC (in_production -> in_review)",
          description: "Akses: PIC tugas atau Head of Media. Mendukung banyak link hasil produksi via resource_items atau resource_urls. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody(
            {
              type: "object",
              properties: {
                note: { type: "string", example: "Draft final sudah diunggah ke folder Drive." },
                resource_urls: { type: "array", items: { type: "string", format: "uri" } },
                resource_items: {
                  type: "array",
                  maxItems: 10,
                  items: {
                    type: "object",
                    required: ["url"],
                    properties: {
                      name: { type: "string", maxLength: 200, example: "Preview Reels v1" },
                      url: { type: "string", format: "uri" },
                    },
                  },
                },
              },
            },
            false
          ),
          responses: standardResponses("200", "Dikirim untuk QC."),
        },
      },
      "/api/tasks/{taskId}/request-revision": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Minta revisi materi (in_review / management_review -> revision)",
          description: "Akses: Head of Media. Field feedback wajib diisi. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            required: ["feedback"],
            properties: {
              feedback: { type: "string", minLength: 3, example: "Perbaiki kontras teks pada detik ke-12." },
            },
          }),
          responses: standardResponses("200", "Revisi diminta."),
        },
      },
      "/api/tasks/{taskId}/resubmit": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Kirim ulang hasil revisi (revision -> in_review)",
          description: "Akses: PIC tugas atau Head of Media. Mendukung banyak link hasil revisi via resource_items atau resource_urls. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody(
            {
              type: "object",
              properties: {
                note: { type: "string", example: "Kontras teks dan typo sudah diperbaiki." },
                resource_urls: { type: "array", items: { type: "string", format: "uri" } },
                resource_items: {
                  type: "array",
                  maxItems: 10,
                  items: {
                    type: "object",
                    required: ["url"],
                    properties: {
                      name: { type: "string", maxLength: 200 },
                      url: { type: "string", format: "uri" },
                    },
                  },
                },
              },
            },
            false
          ),
          responses: standardResponses("200", "Revisi dikirim ulang."),
        },
      },
      "/api/tasks/{taskId}/management-review": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Teruskan materi ke Review Management (in_review -> management_review)",
          description: "Akses: Head of Media. Mencatat keputusan ke task_reviews dan memberi notifikasi ke PIC. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody(
            {
              type: "object",
              properties: {
                feedback: { type: "string", example: "Menunggu persetujuan akhir manajemen." },
                note: { type: "string" },
              },
            },
            false
          ),
          responses: standardResponses("200", "Diteruskan ke Review Management."),
        },
      },
      "/api/tasks/{taskId}/approve": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Setujui materi QC (in_review / management_review -> approved)",
          description: "Akses: Head of Media. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody(
            {
              type: "object",
              properties: { feedback: { type: "string", example: "Sudah sesuai brief, lanjut siap tayang." } },
            },
            false
          ),
          responses: standardResponses("200", "Materi disetujui."),
        },
      },
      "/api/tasks/{taskId}/ready-to-publish": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Tandai siap tayang (approved -> ready_to_publish)",
          description: "Akses: Head of Media. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({ type: "object", properties: { note: { type: "string" } } }, false),
          responses: standardResponses("200", "Ditandai siap tayang."),
        },
      },
      "/api/tasks/{taskId}/complete": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Tandai tugas selesai (in_review / management_review / approved / ready_to_publish -> completed)",
          description: "Akses: Head of Media. Mengisi completed_at otomatis untuk perhitungan kecepatan penyelesaian terhadap deadline. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody(
            {
              type: "object",
              properties: {
                publication_url: { type: "string", format: "uri", example: "https://instagram.com/reel/example" },
                note: { type: "string", example: "Sudah tayang sesuai jadwal." },
              },
            },
            false
          ),
          responses: standardResponses("200", "Tugas selesai."),
        },
      },
      "/api/tasks/{taskId}/cancel": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Batalkan tugas (status aktif -> cancelled)",
          description: "Akses: Head of Media. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({ type: "object", properties: { note: { type: "string" } } }, false),
          responses: standardResponses("200", "Tugas dibatalkan."),
        },
      },
      "/api/tasks/{taskId}/reopen": {
        post: {
          tags: ["Workflow & QC"],
          summary: "Mulai kembali tugas yang selesai atau dibatalkan (completed / cancelled -> in_production)",
          description: "Akses: Head of Media. Mengosongkan completed_at dan mengaktifkan kembali tugas. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({ type: "object", properties: { note: { type: "string" } } }, false),
          responses: standardResponses("200", "Tugas dimulai kembali."),
        },
      },
      "/api/tasks/{taskId}/reviews": {
        get: {
          tags: ["Workflow & QC"],
          summary: "Riwayat review & keputusan QC pada tugas",
          description: "Akses: Scoped.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Riwayat review."),
        },
      },
      "/api/tasks/{taskId}/reviews/{reviewId}": {
        patch: {
          tags: ["Workflow & QC"],
          summary: "Perbarui catatan revisi yang sudah dikirim",
          description: "Akses: Head of Media. Memperbarui feedback pada entri task_reviews, mencatat audit trail, dan mengirim notifikasi ke PIC tugas. Rate-limited.",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("reviewId", "UUID review"),
          ],
          requestBody: jsonBody({
            type: "object",
            required: ["feedback"],
            properties: {
              feedback: {
                type: "string",
                minLength: 3,
                maxLength: 5000,
                example: "Tambahkan logo versi terbaru pada slide terakhir dan perbaiki typo di judul.",
              },
            },
          }),
          responses: standardResponses("200", "Catatan revisi diperbarui."),
        },
      },

      // 5. Assignments, Checklists & Resources
      "/api/tasks/{taskId}/assignments": {
        get: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Daftar PIC yang ditugaskan pada tugas",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Daftar penugasan."),
        },
        post: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Tambahkan PIC pada tugas",
          description: "Akses: Head of Media. Mengirim notifikasi in-app dan email ke PIC baru.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            required: ["user_ids"],
            properties: {
              user_ids: { type: "array", minItems: 1, items: { type: "string", format: "uuid" } },
              primary_assignee_id: { type: "string", format: "uuid", nullable: true },
            },
          }),
          responses: standardResponses("201", "PIC ditambahkan."),
        },
      },
      "/api/tasks/{taskId}/assignments/{userId}": {
        patch: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Tetapkan anggota sebagai PIC Utama",
          description: "Akses: Head of Media.",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("userId", "UUID anggota tim"),
          ],
          requestBody: jsonBody({
            type: "object",
            required: ["is_primary"],
            properties: { is_primary: { type: "boolean", enum: [true] } },
          }),
          responses: standardResponses("200", "PIC utama diperbarui."),
        },
        delete: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Lepas penugasan anggota dari tugas",
          description: "Akses: Head of Media.",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("userId", "UUID anggota tim"),
          ],
          responses: standardResponses("200", "Penugasan dihapus."),
        },
      },
      "/api/tasks/{taskId}/checklists": {
        get: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Daftar checklist pelaksanaan tugas",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Daftar checklist."),
        },
        post: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Tambah item checklist baru pada tugas",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            required: ["title"],
            properties: {
              title: { type: "string", minLength: 2, example: "Periksa ejaan nama narasumber" },
              position: { type: "integer", minimum: 0, default: 0 },
            },
          }),
          responses: standardResponses("201", "Checklist ditambahkan."),
        },
      },
      "/api/checklists/{checklistId}": {
        patch: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Centang/batal centang atau ubah judul item checklist",
          parameters: [uuidParam("checklistId", "UUID checklist")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              title: { type: "string", minLength: 2 },
              is_completed: { type: "boolean", example: true },
              position: { type: "integer", minimum: 0 },
            },
          }),
          responses: standardResponses("200", "Checklist diperbarui."),
        },
        delete: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Hapus item checklist",
          parameters: [uuidParam("checklistId", "UUID checklist")],
          responses: standardResponses("200", "Checklist dihapus."),
        },
      },
      "/api/tasks/{taskId}/resources": {
        get: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Daftar tautan hasil produksi & referensi brief tugas",
          description: "Akses: Scoped (Head of Media, Marketing, dan PIC tugas sesuai visibilitas).",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Daftar resource."),
        },
        post: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Lampirkan tautan hasil produksi (PIC/Head) atau referensi brief (khusus Head)",
          description: "Akses: PIC tugas dapat menambah link hasil produksi (google_drive / external_link); resource_type='reference' khusus Head of Media.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            required: ["name", "url"],
            properties: {
              name: { type: "string", minLength: 2, example: "Preview Video Reels v1" },
              url: { type: "string", format: "uri", example: "https://drive.google.com/drive/folders/example" },
              resource_type: {
                type: "string",
                enum: ["google_drive", "external_link", "reference"],
                default: "google_drive",
              },
            },
          }),
          responses: standardResponses("201", "Resource ditambahkan."),
        },
      },
      "/api/tasks/{taskId}/resources/{resourceId}": {
        patch: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Ubah nama atau URL tautan hasil produksi",
          description: "Akses: Pemilik tautan hasil produksi pada tugasnya atau Head of Media. Referensi Brief hanya dapat diubah oleh Head of Media.",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("resourceId", "UUID resource"),
          ],
          requestBody: jsonBody({
            type: "object",
            properties: {
              name: { type: "string", minLength: 2, maxLength: 200 },
              url: { type: "string", format: "uri" },
            },
          }),
          responses: standardResponses("200", "Resource diperbarui."),
        },
        delete: {
          tags: ["Assignments, Checklists & Resources"],
          summary: "Hapus tautan hasil produksi atau referensi",
          description: "Akses: Pemilik tautan hasil produksi atau Head of Media. Referensi Brief khusus Head of Media.",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("resourceId", "UUID resource"),
          ],
          responses: standardResponses("200", "Resource dihapus."),
        },
      },

      // 6. Comments & Storage Files
      "/api/tasks/{taskId}/comments": {
        get: {
          tags: ["Comments & Storage Files"],
          summary: "Daftar komentar diskusi pada tugas",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("200", "Daftar komentar."),
        },
        post: {
          tags: ["Comments & Storage Files"],
          summary: "Kirim komentar baru pada tugas",
          description: "Akses: Scoped. Mencatat audit trail dan mengirim notifikasi + email. Rate-limited.",
          parameters: [uuidParam("taskId", "UUID tugas")],
          requestBody: jsonBody({
            type: "object",
            required: ["body"],
            properties: {
              body: { type: "string", minLength: 1, maxLength: 4000, example: "Mohon cek revisi warna di slide 2." },
            },
          }),
          responses: standardResponses("201", "Komentar dikirim."),
        },
      },
      "/api/tasks/{taskId}/comments/{commentId}": {
        delete: {
          tags: ["Comments & Storage Files"],
          summary: "Hapus komentar (pemilik atau Head of Media)",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("commentId", "UUID komentar"),
          ],
          responses: standardResponses("200", "Komentar dihapus."),
        },
      },
      "/api/tasks/{taskId}/files": {
        get: {
          tags: ["Comments & Storage Files"],
          summary: "[Dinonaktifkan sementara] Daftar file unggahan langsung (bucket task-assets)",
          description: "Dinonaktifkan sementara (mengembalikan 503 Service Unavailable).",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("503", "Dinonaktifkan sementara."),
        },
        post: {
          tags: ["Comments & Storage Files"],
          summary: "[Dinonaktifkan sementara] Unggah file langsung ke Supabase Storage",
          description: "Dinonaktifkan sementara (mengembalikan 503 Service Unavailable).",
          parameters: [uuidParam("taskId", "UUID tugas")],
          responses: standardResponses("503", "Dinonaktifkan sementara."),
        },
      },
      "/api/tasks/{taskId}/files/{fileId}": {
        get: {
          tags: ["Comments & Storage Files"],
          summary: "[Dinonaktifkan sementara] Buat signed download URL",
          description: "Dinonaktifkan sementara (mengembalikan 503 Service Unavailable).",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("fileId", "UUID file"),
          ],
          responses: standardResponses("503", "Dinonaktifkan sementara."),
        },
        delete: {
          tags: ["Comments & Storage Files"],
          summary: "[Dinonaktifkan sementara] Hapus file dari Storage dan database",
          description: "Dinonaktifkan sementara (mengembalikan 503 Service Unavailable).",
          parameters: [
            uuidParam("taskId", "UUID tugas"),
            uuidParam("fileId", "UUID file"),
          ],
          responses: standardResponses("503", "Dinonaktifkan sementara."),
        },
      },

      // 7. Timeline & Brief Templates
      "/api/timeline": {
        get: {
          tags: ["Timeline & Brief Templates"],
          summary: "Ambil data tugas, proyek, dan dependensi timeline",
          responses: standardResponses("200", "Data timeline."),
        },
      },
      "/api/timeline/dependencies": {
        post: {
          tags: ["Timeline & Brief Templates"],
          summary: "Tambah relasi dependensi antar-tugas (anti circular)",
          description: "Akses: Head of Media.",
          requestBody: jsonBody({
            type: "object",
            required: ["task_id", "depends_on_task_id"],
            properties: {
              task_id: { type: "string", format: "uuid", description: "Tugas lanjutan (successor)." },
              depends_on_task_id: { type: "string", format: "uuid", description: "Tugas prasyarat (predecessor)." },
              dependency_type: {
                type: "string",
                enum: ["finish_to_start", "start_to_start"],
                default: "finish_to_start",
              },
            },
          }),
          responses: standardResponses("201", "Dependensi ditambahkan."),
        },
      },
      "/api/timeline/dependencies/{dependencyId}": {
        delete: {
          tags: ["Timeline & Brief Templates"],
          summary: "Hapus relasi dependensi",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("dependencyId", "UUID dependensi")],
          responses: standardResponses("200", "Dependensi dihapus."),
        },
      },
      "/api/brief-templates": {
        get: {
          tags: ["Timeline & Brief Templates"],
          summary: "Daftar template brief aktif",
          responses: standardResponses("200", "Daftar template brief."),
        },
        post: {
          tags: ["Timeline & Brief Templates"],
          summary: "Buat template brief kustom baru",
          description: "Akses: Head of Media.",
          requestBody: jsonBody({
            type: "object",
            required: ["name", "brief_body"],
            properties: {
              name: { type: "string", minLength: 3, example: "Brief Reels Testimoni" },
              category: { type: "string", example: "Video / Reels" },
              objective: { type: "string", nullable: true },
              output_specs: { type: "string", nullable: true, example: "9:16, 45 detik" },
              brief_body: { type: "string", minLength: 10, example: "Tujuan:\nPesan utama:\nShot list:\nDeadline:" },
              default_priority: { $ref: "#/components/schemas/TaskPriority", default: "medium" },
              default_checklists: { type: "array", items: { type: "string" } },
              reference_notes: { type: "string", nullable: true },
            },
          }),
          responses: standardResponses("201", "Template brief dibuat."),
        },
      },
      "/api/brief-templates/seed": {
        post: {
          tags: ["Timeline & Brief Templates"],
          summary: "Simpan 6 preset template standar DinarKR (idempoten)",
          description: "Akses: Head of Media.",
          responses: standardResponses("201", "Preset standar tersimpan."),
        },
      },
      "/api/brief-templates/{templateId}": {
        get: {
          tags: ["Timeline & Brief Templates"],
          summary: "Detail template brief",
          parameters: [uuidParam("templateId", "UUID template")],
          responses: standardResponses("200", "Detail template."),
        },
        patch: {
          tags: ["Timeline & Brief Templates"],
          summary: "Perbarui template brief",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("templateId", "UUID template")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              name: { type: "string" },
              category: { type: "string" },
              brief_body: { type: "string" },
              default_priority: { $ref: "#/components/schemas/TaskPriority" },
              default_checklists: { type: "array", items: { type: "string" } },
              is_active: { type: "boolean" },
            },
          }),
          responses: standardResponses("200", "Template diperbarui."),
        },
        delete: {
          tags: ["Timeline & Brief Templates"],
          summary: "Arsipkan template brief",
          description: "Akses: Head of Media.",
          parameters: [uuidParam("templateId", "UUID template")],
          responses: standardResponses("200", "Template diarsipkan."),
        },
      },

      // 8. Team Management
      "/api/team/members": {
        post: {
          tags: ["Team Management"],
          summary: "Buat akun anggota tim baru (Supabase Auth + Profile)",
          description: "Akses: Head of Media. Rate-limited.",
          requestBody: jsonBody({
            type: "object",
            required: ["full_name", "email", "role", "password"],
            properties: {
              full_name: { type: "string", minLength: 2, example: "Nadya Putri" },
              email: { type: "string", format: "email", example: "nadya@domainanda.com" },
              role: { $ref: "#/components/schemas/UserRole", default: "creative" },
              password: { type: "string", minLength: 8, example: "PasswordAwal123!" },
            },
          }),
          responses: standardResponses("201", "Anggota tim dibuat."),
        },
      },
      "/api/team/members/{userId}": {
        patch: {
          tags: ["Team Management"],
          summary: "Ubah nama, role, atau status aktif/nonaktif anggota",
          description: "Akses: Head of Media. Dilengkapi proteksi anti nonaktif/turun role akun sendiri. Rate-limited.",
          parameters: [uuidParam("userId", "UUID anggota tim")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              full_name: { type: "string", minLength: 2 },
              role: { $ref: "#/components/schemas/UserRole" },
              is_active: { type: "boolean" },
            },
          }),
          responses: standardResponses("200", "Anggota diperbarui."),
        },
      },
      "/api/team/members/{userId}/password": {
        post: {
          tags: ["Team Management"],
          summary: "Ubah password anggota tim lain",
          description: "Akses: Head of Media (hanya untuk user lain). Rate-limited dan tidak mencatat isi password ke audit log.",
          parameters: [uuidParam("userId", "UUID anggota tim target")],
          requestBody: jsonBody({
            type: "object",
            required: ["new_password", "confirm_password"],
            properties: {
              new_password: { type: "string", minLength: 8, example: "PasswordBaru123!" },
              confirm_password: { type: "string", minLength: 8, example: "PasswordBaru123!" },
            },
          }),
          responses: standardResponses("200", "Password anggota diperbarui."),
        },
      },

      // 8b. Assets (Google Drive Links Repository)
      "/api/assets": {
        get: {
          tags: ["Assets"],
          summary: "Daftar asset Google Drive workspace (termasuk nama pembuat)",
          description: "Akses: Authenticated (Head of Media, Tim Kreatif, dan Marketing).",
          parameters: [
            ...paginationParams,
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            {
              name: "project_id",
              in: "query",
              schema: { type: "string" },
              description: "UUID proyek atau 'general' untuk asset umum.",
            },
          ],
          responses: standardResponses("200", "Daftar asset."),
        },
        post: {
          tags: ["Assets"],
          summary: "Tambah tautan Google Drive asset baru",
          description: "Akses: Head of Media & Tim Kreatif (role Marketing ditolak dengan 403 FORBIDDEN). Rate-limited.",
          requestBody: jsonBody({
            type: "object",
            required: ["title", "drive_url"],
            properties: {
              title: { type: "string", minLength: 2, maxLength: 200, example: "Brand Kit Resmi 2026" },
              category: { type: "string", example: "Brand & Logo", default: "Umum" },
              drive_url: { type: "string", format: "uri", example: "https://drive.google.com/drive/folders/example" },
              links: {
                type: "array",
                maxItems: 10,
                items: {
                  type: "object",
                  required: ["url"],
                  properties: {
                    label: { type: "string", maxLength: 100, example: "Folder Utama" },
                    url: { type: "string", format: "uri" },
                  },
                },
              },
              project_id: { type: "string", format: "uuid", nullable: true },
              description: { type: "string", maxLength: 2000, nullable: true, example: "Logo SVG, PNG transparan, dan panduan warna." },
            },
          }),
          responses: standardResponses("201", "Asset ditambahkan."),
        },
      },
      "/api/assets/{assetId}": {
        patch: {
          tags: ["Assets"],
          summary: "Perbarui detail atau daftar tautan Drive asset",
          description: "Akses: Pembuat asset atau Head of Media (bukan Marketing). Rate-limited.",
          parameters: [uuidParam("assetId", "UUID asset")],
          requestBody: jsonBody({
            type: "object",
            properties: {
              title: { type: "string", minLength: 2, maxLength: 200 },
              category: { type: "string" },
              drive_url: { type: "string", format: "uri" },
              links: {
                type: "array",
                minItems: 1,
                maxItems: 10,
                items: {
                  type: "object",
                  required: ["url"],
                  properties: {
                    label: { type: "string", maxLength: 100 },
                    url: { type: "string", format: "uri" },
                  },
                },
              },
              project_id: { type: "string", format: "uuid", nullable: true },
              description: { type: "string", maxLength: 2000, nullable: true },
            },
          }),
          responses: standardResponses("200", "Asset diperbarui."),
        },
        delete: {
          tags: ["Assets"],
          summary: "Hapus asset dari daftar workspace",
          description: "Akses: Pembuat asset atau Head of Media (bukan Marketing). Rate-limited.",
          parameters: [uuidParam("assetId", "UUID asset")],
          responses: standardResponses("200", "Asset dihapus."),
        },
      },

      // 9. Notifications & Activity Logs
      "/api/notifications": {
        get: {
          tags: ["Notifications & Activity Logs"],
          summary: "Daftar notifikasi in-app akun yang login",
          parameters: [
            ...paginationParams,
            { name: "is_read", in: "query", schema: { type: "string", enum: ["true", "false"] } },
          ],
          responses: standardResponses("200", "Daftar notifikasi."),
        },
      },
      "/api/notifications/{notificationId}/read": {
        patch: {
          tags: ["Notifications & Activity Logs"],
          summary: "Tandai satu notifikasi sudah dibaca",
          parameters: [uuidParam("notificationId", "UUID notifikasi")],
          responses: standardResponses("200", "Notifikasi ditandai terbaca."),
        },
      },
      "/api/notifications/read-all": {
        post: {
          tags: ["Notifications & Activity Logs"],
          summary: "Tandai seluruh notifikasi akun ini sudah dibaca",
          responses: standardResponses("200", "Semua notifikasi terbaca."),
        },
      },
      "/api/notifications/preferences": {
        get: {
          tags: ["Notifications & Activity Logs"],
          summary: "Ambil preferensi notifikasi email (khusus Head of Media)",
          description: "Akses: Head of Media. Anggota tim (creative) menerima 403 FORBIDDEN.",
          responses: standardResponses("200", "Preferensi notifikasi email."),
        },
        patch: {
          tags: ["Notifications & Activity Logs"],
          summary: "Perbarui preferensi notifikasi email (khusus Head of Media)",
          description: "Akses: Head of Media. Anggota tim (creative) menerima 403 FORBIDDEN.",
          requestBody: jsonBody({
            type: "object",
            required: [
              "email_enabled",
              "email_on_assigned",
              "email_on_qc",
              "email_on_deadline",
            ],
            properties: {
              email_enabled: { type: "boolean", example: true },
              email_on_assigned: { type: "boolean", example: true },
              email_on_qc: { type: "boolean", example: true },
              email_on_deadline: { type: "boolean", example: true },
            },
          }),
          responses: standardResponses("200", "Preferensi disimpan."),
        },
      },
      "/api/notifications/test-email": {
        post: {
          tags: ["Notifications & Activity Logs"],
          summary: "Kirim email uji coba Resend ke email Head of Media",
          description: "Akses: Head of Media. Rate-limited maksimal 3 kali per 5 menit.",
          responses: standardResponses("200", "Email uji coba terkirim."),
        },
      },
      "/api/activity-logs": {
        get: {
          tags: ["Notifications & Activity Logs"],
          summary: "Daftar audit trail aktivitas workspace",
          parameters: [
            ...paginationParams,
            { name: "entity_type", in: "query", schema: { type: "string", example: "task" } },
            { name: "entity_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "user_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "date_from", in: "query", schema: { type: "string", format: "date" } },
            { name: "date_to", in: "query", schema: { type: "string", format: "date" } },
          ],
          responses: standardResponses("200", "Daftar activity logs."),
        },
      },

      // 10. Cron & Automation
      "/api/cron/deadline-reminders": {
        get: {
          tags: ["Cron & Automation"],
          summary: "Jalankan job pengingat deadline H-1 (idempoten 24 jam)",
          description: "Akses: Header Authorization: Bearer <CRON_SECRET>. Klik tombol Authorize di atas untuk memasukkan CRON_SECRET.",
          security: [{ BearerCronAuth: [] }],
          responses: standardResponses("200", "Ringkasan eksekusi pengingat H-1."),
        },
      },
    },
  };
}
