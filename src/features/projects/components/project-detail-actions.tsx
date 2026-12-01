"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PROJECT_STATUS_LABELS } from "@/lib/constants/workspace";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ErrorBanner } from "@/components/ui/state-feedback";
import type { ProjectStatus } from "@/types/database.types";

const EDITABLE_PROJECT_STATUSES: ProjectStatus[] = [
  "planning",
  "active",
  "completed",
];

interface ProjectDetailActionsProps {
  project: {
    id: string;
    name: string;
    description: string | null;
    status: ProjectStatus;
    start_date: string | null;
    end_date: string | null;
  };
}

export function ProjectDetailActions({ project }: ProjectDetailActionsProps) {
  const router = useRouter();
  const nameId = useId();
  const descId = useId();
  const statusId = useId();
  const startId = useId();
  const endId = useId();

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [status, setStatus] = useState<ProjectStatus>(
    project.status === "archived" ? "active" : project.status
  );
  const [startDate, setStartDate] = useState(project.start_date ?? "");
  const [endDate, setEndDate] = useState(project.end_date ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function openEdit() {
    setName(project.name);
    setDescription(project.description ?? "");
    setStatus(project.status === "archived" ? "active" : project.status);
    setStartDate(project.start_date ?? "");
    setEndDate(project.end_date ?? "");
    setErrorMsg(null);
    setEditOpen(true);
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          status,
          start_date: startDate || null,
          end_date: endDate || null,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memperbarui data proyek.");
        return;
      }

      setEditOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat memperbarui proyek.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveConfirm() {
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch(`/api/projects/${project.id}/archive`, {
        method: "POST",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal mengarsipkan proyek.");
        return;
      }

      setArchiveOpen(false);
      router.push("/projects");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat mengarsipkan proyek.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReopenConfirm() {
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch(`/api/projects/${project.id}/reopen`, {
        method: "POST",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memulai kembali proyek.");
        return;
      }

      setReopenOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat memulai kembali proyek.");
    } finally {
      setSubmitting(false);
    }
  }

  const canReopen =
    project.status === "completed" || project.status === "archived";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canReopen && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setReopenOpen(true);
            }}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90"
          >
            Mulai kembali
          </button>
        )}

        <button
          type="button"
          onClick={openEdit}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Ubah proyek
        </button>

        {project.status !== "archived" && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setArchiveOpen(true);
            }}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-semibold text-[var(--text-muted)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)]"
          >
            Arsipkan
          </button>
        )}

        <Link
          href={`/tasks?new=1&project_id=${project.id}`}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
        >
          Tambah tugas di proyek ini
        </Link>
      </div>

      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Ubah Detail Proyek"
        description="Perbarui nama, deskripsi, status, atau jadwal kampanye proyek."
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {errorMsg && <ErrorBanner title="Gagal menyimpan" message={errorMsg} />}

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
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={descId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Deskripsi kampanye
            </label>
            <textarea
              id={descId}
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={statusId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Status proyek
            </label>
            <select
              id={statusId}
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="field-control min-h-11"
            >
              {EDITABLE_PROJECT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {PROJECT_STATUS_LABELS[item]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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
                className="field-control min-h-11"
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
                className="field-control min-h-11"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Arsipkan Proyek"
        description="Proyek yang diarsipkan disembunyikan dari daftar proyek aktif, namun riwayat audit tetap tersimpan."
      >
        <div className="space-y-4">
          {errorMsg && <ErrorBanner title="Gagal mengarsipkan" message={errorMsg} />}

          <p className="text-sm text-[var(--text-primary)]">
            Yakin ingin mengarsipkan proyek <strong>{project.name}</strong>?
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setArchiveOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleArchiveConfirm}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-danger-ink)] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Mengarsipkan..." : "Ya, arsipkan proyek"}
            </button>
          </div>
        </div>
      </ModalDialog>
      <ModalDialog
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Mulai Kembali Proyek"
        description="Proyek ini akan diaktifkan kembali sehingga tim dapat melanjutkan produksi dan menambahkan tugas baru."
      >
        <div className="space-y-4">
          {errorMsg && (
            <ErrorBanner title="Gagal memulai kembali" message={errorMsg} />
          )}

          <p className="text-sm text-[var(--text-primary)]">
            Yakin ingin memulai kembali proyek <strong>{project.name}</strong> ke status <strong>Aktif</strong>?
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReopenOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleReopenConfirm}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Memproses..." : "Ya, mulai kembali"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </>
  );
}
