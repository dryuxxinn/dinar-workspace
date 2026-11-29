"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TaskPriorityBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import type { TaskListItem } from "@/features/tasks";

interface ApprovalQueueClientProps {
  initialQueue: TaskListItem[];
}

export function ApprovalQueueClient({ initialQueue }: ApprovalQueueClientProps) {
  const router = useRouter();
  const feedbackId = useId();
  const [queue, setQueue] = useState<TaskListItem[]>(initialQueue);
  const [selectedTask, setSelectedTask] = useState<TaskListItem | null>(null);
  const [decision, setDecision] = useState<"approve" | "request_revision" | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTask || !decision) return;

    setErrorMsg(null);
    setBusy(true);
    try {
      const endpoint =
        decision === "approve" ? "approve" : "request-revision";
      const res = await fetch(`/api/tasks/${selectedTask.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feedback: feedback.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan keputusan QC.");
        return;
      }

      setQueue((prev) => prev.filter((item) => item.id !== selectedTask.id));
      setSelectedTask(null);
      setDecision(null);
      setFeedback("");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat mengirim keputusan QC.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Approval &amp; Quality Control
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Antrean Review Head of Media ({queue.length})
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Periksa hasil produksi yang berstatus Menunggu QC. Keputusan revisi wajib disertai feedback; catatan approval bersifat opsional.
        </p>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {queue.length === 0 ? (
        <EmptyState
          title="Tidak ada materi menunggu QC"
          description="Seluruh tugas yang telah diajukan oleh tim kreatif sudah diproses. Antrean baru akan tampil otomatis saat ada materi masuk."
          action={
            <Link
              href="/tasks"
              className="inline-flex h-10 items-center rounded-[6px] border border-[var(--border-strong)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Lihat board produksi
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {queue.map((task) => {
            const overdue = isTaskOverdue(task.due_date, task.status);
            const primary =
              task.task_assignments.find((a) => a.is_primary) ??
              task.task_assignments[0];

            return (
              <article
                key={task.id}
                className="flex flex-col gap-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <TaskPriorityBadge priority={task.priority} />
                    <span className="text-xs font-semibold text-[var(--brand-khaki)]">
                      {formatTaskProjectLabel(
                        task.project?.name,
                        task.custom_project_label
                      )}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        overdue
                          ? "text-[var(--status-danger-ink)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      Deadline: {formatDate(task.due_date)}
                    </span>
                  </div>

                  <Link
                    href={`/tasks/${task.id}`}
                    className="block text-base font-bold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                  >
                    {task.title}
                  </Link>

                  {primary?.profile && (
                    <div className="flex items-center gap-2">
                      <AvatarChip
                        name={primary.profile.full_name}
                        avatarUrl={primary.profile.avatar_url}
                        isPrimary={primary.is_primary}
                      />
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        PIC: {primary.profile.full_name}
                        {task.task_assignments.length > 1
                          ? ` (+${task.task_assignments.length - 1} lainnya)`
                          : ""}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/tasks/${task.id}`}
                    className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Buka detail &amp; aset
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setFeedback("");
                      setSelectedTask(task);
                      setDecision("request_revision");
                    }}
                    className="inline-flex h-11 items-center rounded-[6px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] px-3.5 text-xs font-bold text-[var(--status-danger-ink)] hover:opacity-90"
                  >
                    Minta revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setFeedback("");
                      setSelectedTask(task);
                      setDecision("approve");
                    }}
                    className="inline-flex h-11 items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-xs font-bold text-white hover:opacity-90"
                  >
                    Setujui
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={selectedTask !== null && decision !== null}
        onClose={() => {
          setSelectedTask(null);
          setDecision(null);
          setFeedback("");
        }}
        title={
          decision === "approve"
            ? "Konfirmasi Persetujuan (Approve)"
            : "Minta Revisi Materi"
        }
        description={selectedTask ? `Tugas: ${selectedTask.title}` : undefined}
      >
        <form onSubmit={handleSubmitDecision} className="space-y-4">
          <div>
            <label
              htmlFor={feedbackId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              {decision === "request_revision"
                ? "Feedback revisi (wajib diisi)"
                : "Catatan persetujuan (opsional)"}
            </label>
            <textarea
              id={feedbackId}
              rows={4}
              required={decision === "request_revision"}
              minLength={decision === "request_revision" ? 3 : undefined}
              placeholder={
                decision === "request_revision"
                  ? "Jelaskan revisi yang dibutuhkan agar tim kreatif dapat segera memperbaiki..."
                  : "Opsional: catatan singkat untuk tim kreatif..."
              }
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setSelectedTask(null);
                setDecision(null);
              }}
              className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {busy
                ? "Menyimpan..."
                : decision === "approve"
                  ? "Konfirmasi setujui"
                  : "Kirim permintaan revisi"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
