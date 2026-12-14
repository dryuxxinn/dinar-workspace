"use client";

import { useId, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showWorkspaceToast } from "@/components/ui/workspace-toast";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { TaskListItem } from "@/features/tasks";

interface ApprovalQueueClientProps {
  initialQueue: TaskListItem[];
}

type ApprovalDecision =
  | "approve"
  | "management_review"
  | "complete"
  | "request_revision";

type QueueStatusFilter =
  | "all"
  | "in_review"
  | "management_review"
  | "approved";

export function ApprovalQueueClient({
  initialQueue,
}: ApprovalQueueClientProps) {
  const router = useRouter();
  const feedbackId = useId();
  const publicationUrlId = useId();

  const [queue, setQueue] = useState<TaskListItem[]>(initialQueue);
  const [statusFilter, setStatusFilter] = useState<QueueStatusFilter>("all");
  const [selectedTask, setSelectedTask] = useState<TaskListItem | null>(null);
  const [decision, setDecision] = useState<ApprovalDecision | null>(null);
  const [feedback, setFeedback] = useState("");
  const [publicationUrl, setPublicationUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const inReviewCount = queue.filter((t) => t.status === "in_review").length;
  const managementReviewCount = queue.filter(
    (t) => t.status === "management_review"
  ).length;
  const approvedCount = queue.filter((t) => t.status === "approved").length;

  const visibleQueue = queue.filter((task) =>
    statusFilter === "all" ? true : task.status === statusFilter
  );

  function openDecisionModal(task: TaskListItem, nextDecision: ApprovalDecision) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setFeedback("");
    setPublicationUrl("");
    setSelectedTask(task);
    setDecision(nextDecision);
  }

  async function handleSubmitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTask || !decision) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const endpoint =
        decision === "approve"
          ? "approve"
          : decision === "management_review"
            ? "management-review"
            : decision === "complete"
              ? "complete"
              : "request-revision";

      const payload =
        decision === "complete"
          ? {
              publication_url: publicationUrl.trim() || undefined,
              note: feedback.trim() || undefined,
            }
          : decision === "management_review"
            ? {
                feedback: feedback.trim() || undefined,
                note: feedback.trim() || undefined,
              }
            : {
                feedback: feedback.trim() || undefined,
              };

      const res = await fetch(`/api/tasks/${selectedTask.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan keputusan QC.");
        return;
      }

      let toastTitle = "Keputusan QC disimpan";
      if (decision === "management_review") {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === selectedTask.id
              ? { ...item, status: "management_review" }
              : item
          )
        );
        toastTitle = "Diteruskan ke Review Management";
        setSuccessMsg(
          `"${selectedTask.title}" diteruskan ke Review Management.`
        );
      } else if (decision === "approve") {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === selectedTask.id
              ? { ...item, status: "approved" }
              : item
          )
        );
        toastTitle = "Draft produksi disetujui";
        setSuccessMsg(`"${selectedTask.title}" telah disetujui.`);
      } else {
        setQueue((prev) => prev.filter((item) => item.id !== selectedTask.id));
        toastTitle =
          decision === "complete"
            ? "Tugas ditandai selesai"
            : "Permintaan revisi dikirim";
        setSuccessMsg(
          decision === "complete"
            ? `"${selectedTask.title}" ditandai selesai.`
            : `Permintaan revisi untuk "${selectedTask.title}" telah dikirim.`
        );
      }

      const taskTitleSnapshot = selectedTask.title;
      setSelectedTask(null);
      setDecision(null);
      setFeedback("");
      setPublicationUrl("");
      showWorkspaceToast({
        title: toastTitle,
        description: taskTitleSnapshot,
      });
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat mengirim keputusan QC.");
    } finally {
      setBusy(false);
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
            Approval &amp; Quality Control
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Antrean Review Head of Media ({queue.length})
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Periksa draft hasil produksi tim. Anda dapat memilih Disetujui, teruskan ke Review Management, langsung tandai Selesai, atau Minta Revisi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: `Semua (${queue.length})` },
              { key: "in_review", label: `Menunggu QC (${inReviewCount})` },
              {
                key: "management_review",
                label: `Review Management (${managementReviewCount})`,
              },
              { key: "approved", label: `Disetujui (${approvedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex h-11 cursor-pointer items-center rounded-full border px-3.5 text-xs font-bold transition-colors ${
                statusFilter === tab.key
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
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

      {visibleQueue.length === 0 ? (
        <EmptyState
          title="Tidak ada materi menunggu keputusan"
          description={
            queue.length === 0
              ? "Seluruh tugas yang diajukan tim kreatif sudah diproses. Antrean baru akan tampil otomatis saat ada materi masuk."
              : "Tidak ada tugas pada filter status ini. Pilih tab Semua untuk melihat seluruh antrean."
          }
          action={
            <Link
              href="/tasks"
              className="inline-flex h-11 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Lihat tugas produksi
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleQueue.map((task, idx) => {
            const overdue = isTaskOverdue(
              task.due_date,
              task.status,
              new Date(),
              task.submitted_for_review_at
            );
            const primary =
              task.task_assignments.find((a) => a.is_primary) ??
              task.task_assignments[0];
            const draft = task.latest_draft;

            return (
              <article
                key={task.id}
                style={{ "--stagger": Math.min(idx + 1, 7) } as CSSProperties}
                className="bento-card bento-card-interactive pop-in flex flex-col gap-4 rounded-[20px] p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <TaskStatusBadge status={task.status} />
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

                  <div className="flex flex-wrap items-center gap-3">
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

                    {draft?.url && (
                      <a
                        href={draft.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        <WorkspaceIcon name="external" size={12} />
                        <span>{draft.label}</span>
                        {draft.total_links && draft.total_links > 1 && (
                          <span className="text-[var(--text-muted)]">
                            (+{draft.total_links - 1} link lainnya)
                          </span>
                        )}
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/tasks/${task.id}`}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Detail
                  </Link>
                  {task.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => openDecisionModal(task, "request_revision")}
                      className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] px-3 text-xs font-bold text-[var(--status-danger-ink)] hover:opacity-90"
                    >
                      Minta revisi
                    </button>
                  )}
                  {task.status === "in_review" && (
                    <button
                      type="button"
                      onClick={() =>
                        openDecisionModal(task, "management_review")
                      }
                      className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3 text-xs font-bold text-[var(--status-warn-ink)] hover:opacity-90"
                    >
                      Review Management
                    </button>
                  )}
                  {task.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => openDecisionModal(task, "approve")}
                      className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 text-xs font-bold text-[var(--status-ok-ink)] hover:opacity-90"
                    >
                      Disetujui
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openDecisionModal(task, "complete")}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-3.5 text-xs font-bold text-white hover:opacity-90"
                  >
                    Selesai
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
          setPublicationUrl("");
        }}
        title={
          decision === "approve"
            ? "Setujui Materi (Disetujui)"
            : decision === "management_review"
              ? "Teruskan ke Review Management"
              : decision === "complete"
                ? "Tandai Tugas Selesai"
                : "Minta Revisi Materi"
        }
        description={selectedTask ? `Tugas: ${selectedTask.title}` : undefined}
      >
        <form onSubmit={handleSubmitDecision} className="space-y-4">
          {decision === "complete" && (
            <div>
              <label
                htmlFor={publicationUrlId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                URL hasil publikasi (opsional)
              </label>
              <input
                id={publicationUrlId}
                type="url"
                placeholder="https://..."
                value={publicationUrl}
                onChange={(e) => setPublicationUrl(e.target.value)}
                className="field-control min-h-11"
              />
            </div>
          )}

          <div>
            <label
              htmlFor={feedbackId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              {decision === "request_revision"
                ? "Feedback revisi (wajib diisi)"
                : decision === "management_review"
                  ? "Catatan untuk Review Management (opsional)"
                  : decision === "complete"
                    ? "Catatan penyelesaian (opsional)"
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
                  : decision === "management_review"
                    ? "Opsional: catatan singkat saat materi diteruskan ke manajemen..."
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
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? "Menyimpan..."
                : decision === "approve"
                  ? "Konfirmasi Disetujui"
                  : decision === "management_review"
                    ? "Kirim ke Review Management"
                    : decision === "complete"
                      ? "Tandai Selesai"
                      : "Kirim permintaan revisi"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
