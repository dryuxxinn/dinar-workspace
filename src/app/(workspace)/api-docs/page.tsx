import type { Metadata } from "next";
import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { SwaggerUiViewer } from "@/components/shared/swagger-ui-viewer";

export const metadata: Metadata = {
  title: "API Docs (Swagger)",
};

export default async function ApiDocsPage() {
  const { profile } = await requireAuthenticatedContext();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Developer &amp; QA Tools
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            API Explorer (Swagger UI)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Uji seluruh 43 endpoint REST API secara manual memakai sesi login Anda saat ini.
          </p>
        </div>

        <a
          href="/api/openapi"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Lihat JSON OpenAPI
        </a>
      </div>

      <div className="grid gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)] sm:grid-cols-2">
        <div>
          <p className="font-bold text-[var(--text-primary)]">
            Sesi Aktif Otomatis
          </p>
          <p className="mt-1">
            Setiap tombol <strong>Try it out</strong> mengirim cookie sesi login milik{" "}
            <strong className="text-[var(--text-primary)]">{profile.full_name}</strong>{" "}
            ({ROLE_LABELS[profile.role]}). Anda tidak perlu menyalin token manual untuk endpoint workspace.
          </p>
        </div>
        <div>
          <p className="font-bold text-[var(--text-primary)]">
            Endpoint Cron &amp; Proteksi RBAC
          </p>
          <p className="mt-1">
            Khusus <code>GET /api/cron/deadline-reminders</code>, klik tombol{" "}
            <strong>Authorize</strong> di Swagger lalu masukkan nilai{" "}
            <code>CRON_SECRET</code>. Endpoint khusus Head of Media akan otomatis mengembalikan{" "}
            <code>403 Forbidden</code> jika dicoba memakai akun Tim Kreatif.
          </p>
        </div>
      </div>

      <SwaggerUiViewer specUrl="/api/openapi" />
    </div>
  );
}
