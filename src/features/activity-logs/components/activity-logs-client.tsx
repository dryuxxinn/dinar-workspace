"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { formatDateTime } from "@/lib/utils/format";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import type { ActivityLogWithActor } from "@/features/activity-logs";
import type { ProfileRow } from "@/types/database.types";

interface PaginationState {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

interface ActivityLogsClientProps {
  initialLogs: ActivityLogWithActor[];
  initialPagination: PaginationState;
  members: Pick<ProfileRow, "id" | "full_name" | "role">[];
}

const ENTITY_LABELS: Record<string, string> = {
  task: "Tugas",
  project: "Proyek",
  asset: "Asset Drive",
  brief_template: "Template Brief",
  profile: "Anggota Tim",
  workspace_settings: "Identitas Workspace",
  task_comment: "Komentar",
  storage_file: "File Unggahan",
};

const ACTION_LABELS: Record<string, string> = {
  project_created: "Membuat proyek",
  project_updated: "Memperbarui proyek",
  project_reopened: "Memulai kembali proyek",
  project_archived: "Mengarsipkan proyek",
  task_created: "Membuat tugas",
  task_updated: "Memperbarui tugas",
  task_archived: "Mengarsipkan tugas",
  task_assigned: "Menugaskan PIC",
  task_unassigned: "Melepas penugasan PIC",
  primary_assignee_changed: "Mengubah PIC utama",
  status_changed: "Mengubah status workflow",
  review_submitted: "Mengirim draft untuk QC",
  approval_granted: "Menyetujui materi (QC)",
  review_approved: "Menyetujui materi (QC)",
  management_review_requested: "Meneruskan ke Review Management",
  revision_requested: "Meminta revisi materi",
  review_revision_requested: "Meminta revisi materi",
  review_feedback_updated: "Memperbarui catatan revisi",
  task_completed: "Menandai tugas selesai",
  task_cancelled: "Membatalkan tugas",
  task_reopened: "Memulai kembali tugas",
  resource_added: "Menambahkan tautan tugas",
  resource_updated: "Mengubah tautan tugas",
  resource_deleted: "Menghapus tautan tugas",
  asset_created: "Menambahkan asset Drive",
  asset_updated: "Memperbarui asset Drive",
  asset_deleted: "Menghapus asset Drive",
  template_created: "Membuat template brief",
  template_updated: "Memperbarui template brief",
  template_deleted: "Menghapus template brief",
  brief_template_created: "Membuat template brief",
  brief_template_updated: "Memperbarui template brief",
  brief_templates_seeded: "Memuat preset template standar",
  member_created: "Menambahkan anggota tim",
  member_updated: "Memperbarui profil anggota",
  role_changed: "Mengubah role anggota",
  member_deactivated: "Menonaktifkan anggota",
  member_reactivated: "Mengaktifkan ulang anggota",
  password_reset_by_head: "Mengubah password anggota tim",
  workspace_branding_updated: "Memperbarui identitas workspace",
  workspace_logo_updated: "Mengganti logo workspace",
  workspace_logo_removed: "Menghapus logo kustom workspace",
  comment_added: "Menambahkan komentar tugas",
  file_uploaded: "Mengunggah file ke tugas",
  file_deleted: "Menghapus file tugas",
};

function getEntityLink(entityType: string, entityId: string): string | null {
  if (entityType === "task") return `/tasks/${entityId}`;
  if (entityType === "project") return `/projects/${entityId}`;
  if (entityType === "asset") return "/assets";
  if (entityType === "brief_template") return "/templates";
  if (entityType === "profile") return "/team";
  return null;
}

function summarizeDetails(details: unknown): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return "Tercatat oleh sistem";
  }

  const record = details as Record<string, unknown>;
  const parts: string[] = [];

  if (typeof record.title === "string") parts.push(record.title);
  if (typeof record.name === "string") parts.push(record.name);
  if (typeof record.full_name === "string") parts.push(record.full_name);
  if (typeof record.file_name === "string") parts.push(record.file_name);
  if (typeof record.from_status === "string" && typeof record.to_status === "string") {
    parts.push(`${record.from_status} ke ${record.to_status}`);
  } else if (typeof record.status === "string") {
    parts.push(`Status: ${record.status}`);
  }
  if (typeof record.role === "string") parts.push(`Role: ${record.role}`);
  if (typeof record.feedback === "string" && record.feedback.trim()) {
    parts.push(`Catatan: ${record.feedback.slice(0, 80)}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Perubahan metadata tersimpan";
}

export function ActivityLogsClient({
  initialLogs,
  initialPagination,
  members,
}: ActivityLogsClientProps) {
  const entityId = useId();
  const actorId = useId();
  const fromId = useId();
  const toId = useId();

  const [logs, setLogs] = useState<ActivityLogWithActor[]>(initialLogs);
  const [pagination, setPagination] = useState<PaginationState>(initialPagination);
  const [entityType, setEntityType] = useState("");
  const [userId, setUserId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function fetchLogs(nextPage: number, overrides?: {
    entityType?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const et = overrides?.entityType ?? entityType;
    const uid = overrides?.userId ?? userId;
    const df = overrides?.dateFrom ?? dateFrom;
    const dt = overrides?.dateTo ?? dateTo;

    setLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams();
      params.set("page", String(nextPage));
      params.set("limit", String(pagination.limit));
      if (et) params.set("entity_type", et);
      if (uid) params.set("user_id", uid);
      if (df) params.set("date_from", df);
      if (dt) params.set("date_to", dt);

      const response = await fetch(`/api/activity-logs?${params.toString()}`);
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memuat riwayat aktivitas.");
        return;
      }

      setLogs(json.data ?? []);
      if (json.pagination) {
        setPagination(json.pagination);
      }
    } catch {
      setErrorMsg("Koneksi terputus saat memuat audit trail.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setEntityType("");
    setUserId("");
    setDateFrom("");
    setDateTo("");
    void fetchLogs(1, { entityType: "", userId: "", dateFrom: "", dateTo: "" });
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Audit Trail
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Riwayat Aktivitas Workspace ({pagination.total})
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Catatan kronologis aksi operasional proyek, tugas, QC, template, dan akun tim.
        </p>
      </div>

      {/* Filter toolbar */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void fetchLogs(1);
        }}
        className="grid gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-3">
          <label
            htmlFor={entityId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Entitas
          </label>
          <select
            id={entityId}
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="field-control min-h-11"
          >
            <option value="">Semua entitas</option>
            {Object.entries(ENTITY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor={actorId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Pelaku
          </label>
          <select
            id={actorId}
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="field-control min-h-11"
          >
            <option value="">Semua anggota</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.full_name} ({ROLE_LABELS[member.role]})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor={fromId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Dari tanggal
          </label>
          <input
            id={fromId}
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="field-control min-h-11"
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor={toId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Sampai tanggal
          </label>
          <input
            id={toId}
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="field-control min-h-11"
          />
        </div>

        <div className="flex items-end gap-2 lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-3 text-xs font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
          >
            {loading ? "Memuat..." : "Terapkan"}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleReset}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Reset
          </button>
        </div>
      </form>

      {errorMsg && (
        <ErrorBanner
          title="Gagal memuat audit trail"
          message={errorMsg}
          onRetry={() => void fetchLogs(pagination.page)}
        />
      )}

      {logs.length === 0 ? (
        <EmptyState
          title="Belum ada log aktivitas yang sesuai"
          description="Aktivitas produksi, persetujuan QC, perubahan proyek, dan pengelolaan tim akan tercatat di sini secara otomatis."
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabel riwayat aktivitas workspace"
          className="table-wrapper"
        >
          <table className="data-table">
            <caption className="visually-hidden">
              Audit trail aktivitas operasional DinarKR Media Workspace
            </caption>
            <thead>
              <tr>
                <th scope="col">Waktu</th>
                <th scope="col">Pelaku</th>
                <th scope="col">Entitas</th>
                <th scope="col">Aksi</th>
                <th scope="col">Ringkasan Detail</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => {
                const href = getEntityLink(entry.entity_type, entry.entity_id);
                const entityLabel =
                  ENTITY_LABELS[entry.entity_type] ?? entry.entity_type;
                const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;

                return (
                  <tr key={entry.id}>
                    <td data-label="Waktu">
                      <span className="whitespace-nowrap text-xs text-[var(--text-muted)]">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </td>
                    <th scope="row">
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {entry.actor?.full_name ?? "Sistem"}
                      </span>
                      {entry.actor?.role && (
                        <span className="block text-[11px] font-normal text-[var(--text-muted)]">
                          {ROLE_LABELS[entry.actor.role]}
                        </span>
                      )}
                    </th>
                    <td data-label="Entitas">
                      {href ? (
                        <Link
                          href={href}
                          className="inline-flex rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          {entityLabel}
                        </Link>
                      ) : (
                        <span className="inline-flex rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                          {entityLabel}
                        </span>
                      )}
                    </td>
                    <td data-label="Aksi">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {actionLabel}
                      </span>
                    </td>
                    <td data-label="Ringkasan Detail">
                      <span className="text-xs text-[var(--text-muted)]">
                        {summarizeDetails(entry.details)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination.total_pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <p className="text-[var(--text-muted)]">
            Halaman <strong>{pagination.page}</strong> dari{" "}
            <strong>{pagination.total_pages}</strong> ({pagination.total} catatan)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || pagination.page <= 1}
              onClick={() => void fetchLogs(pagination.page - 1)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={loading || pagination.page >= pagination.total_pages}
              onClick={() => void fetchLogs(pagination.page + 1)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
