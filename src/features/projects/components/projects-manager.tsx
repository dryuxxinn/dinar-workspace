"use client";

import { useId, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showWorkspaceToast } from "@/components/ui/workspace-toast";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/lib/constants/workspace";
import { formatDate } from "@/lib/utils/format";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ProjectStatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { ProjectWithStats } from "@/features/projects";
import type { ProjectStatus } from "@/types/database.types";

interface ProjectsManagerProps {
  initialProjects: ProjectWithStats[];
  isHeadOfMedia: boolean;
}

export function ProjectsManager({
  initialProjects,
  isHeadOfMedia,
}: ProjectsManagerProps) {
  const router = useRouter();
  const searchId = useId();
  const statusFilterId = useId();
  const nameId = useId();
  const descId = useId();
  const statusId = useId();
  const startId = useId();
  const endId = useId();

  const [projects, setProjects] = useState<ProjectWithStats[]>(initialProjects);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [reopeningId, setReopeningId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const filtered = projects.filter((project) => {
    const matchSearch =
      !search.trim() ||
      project.name.toLowerCase().includes(search.trim().toLowerCase());
    const matchStatus =
      statusFilter === "all" || project.status === statusFilter;
    return matchSearch && matchStatus;
  });

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description.trim() || null,
          status,
          start_date: startDate || null,
          end_date: endDate || null,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setErrorMsg(json.error?.message ?? "Gagal membuat proyek.");
        return;
      }

      const createdProjectName = name.trim();
      setProjects((prev) => [
        { ...json.data, total_tasks: 0, completed_tasks: 0 },
        ...prev,
      ]);
      setName("");
      setDescription("");
      setStatus("active");
      setStartDate("");
      setEndDate("");
      setCreateOpen(false);
      showWorkspaceToast({
        title: "Proyek berhasil dibuat",
        description: createdProjectName,
      });
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat membuat proyek.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveProject(projectId: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setArchivingId(projectId);
    try {
      const response = await fetch(`/api/projects/${projectId}/archive`, {
        method: "POST",
      });
      const json = await response.json();
      if (!response.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengarsipkan proyek.");
        return;
      }
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      showWorkspaceToast({
        title: "Proyek diarsipkan",
        variant: "info",
      });
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat mengarsipkan proyek.");
    } finally {
      setArchivingId(null);
    }
  }

  async function handleReopenProject(projectId: string, projectName: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setReopeningId(projectId);
    try {
      const response = await fetch(`/api/projects/${projectId}/reopen`, {
        method: "POST",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json.error?.message ?? "Gagal memulai kembali proyek.");
        return;
      }
      setProjects((prev) =>
        prev.map((item) =>
          item.id === projectId
            ? { ...item, status: "active", archived_at: null }
            : item
        )
      );
      const reopenText = `Proyek "${projectName}" berhasil dimulai kembali.`;
      setSuccessMsg(reopenText);
      showWorkspaceToast({
        title: "Proyek dimulai kembali",
        description: projectName,
      });
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat memulai kembali proyek.");
    } finally {
      setReopeningId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div
        style={{ "--stagger": 0 } as CSSProperties}
        className="pop-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Proyek &amp; Campaign
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Daftar Proyek Media
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {isHeadOfMedia
              ? "Kelola proyek dan campaign aktif beserta progres penyelesaian tugasnya."
              : "Menampilkan proyek yang memiliki tugas produksi yang ditugaskan kepada Anda."}
          </p>
        </div>

        {isHeadOfMedia && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setCreateOpen(true);
            }}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] hover:opacity-90 active:scale-[0.985]"
          >
            <WorkspaceIcon name="plus" size={16} />
            <span>Buat proyek</span>
          </button>
        )}
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      <div
        style={{ "--stagger": 1 } as CSSProperties}
        className="bento-card pop-in grid gap-3 rounded-[18px] p-4 sm:grid-cols-12"
      >
        <div className="sm:col-span-8">
          <label
            htmlFor={searchId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Cari nama proyek
          </label>
          <input
            id={searchId}
            type="search"
            enterKeyHint="search"
            placeholder="Ketik nama proyek atau campaign..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field-control"
          />
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor={statusFilterId}
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Filter status
          </label>
          <select
            id={statusFilterId}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="field-control"
          >
            <option value="all">Semua status</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada proyek ditemukan"
          description={
            projects.length === 0
              ? isHeadOfMedia
                ? "Belum ada proyek dibuat. Klik tombol Buat proyek untuk memulai."
                : "Anda belum memiliki penugasan tugas pada proyek aktif mana pun."
              : "Coba ubah kata kunci pencarian atau filter status."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((project, idx) => {
            const pct =
              project.total_tasks === 0
                ? 0
                : Math.round((project.completed_tasks / project.total_tasks) * 100);
            return (
              <article
                key={project.id}
                style={{ "--stagger": Math.min(idx + 2, 7) } as CSSProperties}
                className="bento-card bento-card-interactive pop-in flex flex-col justify-between rounded-[20px] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/projects/${project.id}`}
                      className="text-base font-bold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                    >
                      {project.name}
                    </Link>
                    <ProjectStatusBadge status={project.status} />
                  </div>

                  {project.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-[var(--text-muted)]">
                      {project.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span>Mulai: {formatDate(project.start_date)}</span>
                    <span>Target: {formatDate(project.end_date)}</span>
                  </div>
                </div>

                <div className="mt-5 border-t border-[var(--border-default)] pt-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--text-muted)]">
                      {project.completed_tasks} / {project.total_tasks} tugas selesai
                    </span>
                    <span className="text-[var(--text-primary)] tabular-nums">{pct}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="progress-sweep h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background:
                          "linear-gradient(90deg, var(--brand-primary) 0%, var(--brand-gold) 100%)",
                      }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex h-11 cursor-pointer items-center rounded-full border border-[var(--border-default)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Lihat detail
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      {isHeadOfMedia &&
                        (project.status === "completed" ||
                          project.status === "archived") && (
                          <button
                            type="button"
                            disabled={reopeningId === project.id}
                            onClick={() =>
                              handleReopenProject(project.id, project.name)
                            }
                            className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-3 text-xs font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {reopeningId === project.id
                              ? "Memproses..."
                              : "Mulai kembali"}
                          </button>
                        )}

                      {isHeadOfMedia && project.status !== "archived" && (
                        <button
                          type="button"
                          disabled={archivingId === project.id}
                          onClick={() => handleArchiveProject(project.id)}
                          className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {archivingId === project.id
                            ? "Mengarsipkan..."
                            : "Arsipkan"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Proyek Baru"
        description="Buat wadah proyek atau campaign untuk mengelompokkan tugas tim kreatif."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label
              htmlFor={nameId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Nama proyek
            </label>
            <input
              id={nameId}
              type="text"
              required
              minLength={3}
              maxLength={200}
              placeholder="Contoh: Campaign Ramadan DinarKR"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={descId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Deskripsi singkat
            </label>
            <textarea
              id={descId}
              rows={3}
              placeholder="Tujuan campaign, kanal distribusi, dan catatan utama..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor={statusId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Status
              </label>
              <select
                id={statusId}
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="field-control"
              >
                <option value="planning">Perencanaan</option>
                <option value="active">Aktif</option>
                <option value="completed">Selesai</option>
              </select>
            </div>
            <div>
              <label
                htmlFor={startId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Tanggal mulai
              </label>
              <input
                id={startId}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="field-control"
              />
            </div>
            <div>
              <label
                htmlFor={endId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Target selesai
              </label>
              <input
                id={endId}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="field-control"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan proyek"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
