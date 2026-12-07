"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RESOURCE_TYPE_LABELS,
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants/workspace";
import { formatDate, formatDateTime, isTaskOverdue } from "@/lib/utils/format";
import { getDeadlineIndicator } from "@/features/tasks/utils/deadline-indicator";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import { TaskCollaborationPanels } from "@/features/tasks/components/task-collaboration-panels";
import type { TaskDetail } from "@/features/tasks";
import type {
  ProfileRow,
  ReviewDecision,
  TaskPriority,
  TaskResourceRow,
} from "@/types/database.types";

const MAX_PRODUCTION_LINKS = 10;

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getReviewDecisionBadge(decision: ReviewDecision): {
  label: string;
  className: string;
} {
  switch (decision) {
    case "approved":
      return {
        label: "Disetujui",
        className: "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]",
      };
    case "management_review":
      return {
        label: "Review Management",
        className: "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]",
      };
    case "completed":
      return {
        label: "Diselesaikan",
        className: "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]",
      };
    default:
      return {
        label: "Revisi diminta",
        className:
          "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]",
      };
  }
}

interface TaskDetailClientProps {
  initialTask: TaskDetail;
  currentUserId: string;
  isHeadOfMedia: boolean;
  isMarketing?: boolean;
  creatives: Array<
    Pick<ProfileRow, "id" | "full_name" | "email"> & {
      role?: ProfileRow["role"];
    }
  >;
}

type ActionModalType =
  | null
  | "submit_review"
  | "resubmit"
  | "request_revision"
  | "management_review"
  | "approve"
  | "complete"
  | "cancel"
  | "reopen";

interface LinkDraftRow {
  name: string;
  url: string;
}

export function TaskDetailClient({
  initialTask,
  currentUserId,
  isHeadOfMedia,
  isMarketing = false,
  creatives,
}: TaskDetailClientProps) {
  const router = useRouter();
  const checklistInputId = useId();
  const refNameId = useId();
  const refUrlId = useId();
  const assignSelectId = useId();
  const modalTextId = useId();
  const modalUrlId = useId();
  const editTitleId = useId();
  const editDescId = useId();
  const editPriorityId = useId();
  const editStartId = useId();
  const editDueId = useId();
  const editPublishId = useId();
  const editResNameId = useId();
  const editResUrlId = useId();
  const editReviewFeedbackId = useId();

  const [task, setTask] = useState<TaskDetail>(initialTask);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Action modal state
  const [activeModal, setActiveModal] = useState<ActionModalType>(null);
  const [modalText, setModalText] = useState("");
  const [modalUrl, setModalUrl] = useState("");
  const [modalLinks, setModalLinks] = useState<LinkDraftRow[]>([
    { name: "", url: "" },
  ]);

  // Edit & Archive task modal state (Head of Media)
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(initialTask.title);
  const [editDesc, setEditDesc] = useState(initialTask.description ?? "");
  const [editPriority, setEditPriority] = useState<TaskPriority>(
    initialTask.priority
  );
  const [editStartDate, setEditStartDate] = useState(
    initialTask.start_date ?? ""
  );
  const [editDueDate, setEditDueDate] = useState(
    toDatetimeLocalValue(initialTask.due_date)
  );
  const [editPublishAt, setEditPublishAt] = useState(
    toDatetimeLocalValue(initialTask.publish_at)
  );

  // Resource add / edit states
  const [productionDraftRows, setProductionDraftRows] = useState<
    LinkDraftRow[]
  >([{ name: "", url: "" }]);
  const [savingProductionLinks, setSavingProductionLinks] = useState(false);
  const [refName, setRefName] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [editingResource, setEditingResource] =
    useState<TaskResourceRow | null>(null);
  const [editResName, setEditResName] = useState("");
  const [editResUrl, setEditResUrl] = useState("");

  // Edit Revision Feedback modal state (Head of Media)
  const [editingReview, setEditingReview] = useState<
    TaskDetail["reviews"][number] | null
  >(null);
  const [editReviewFeedback, setEditReviewFeedback] = useState("");

  // Checklist & Assignment inputs
  const [checklistTitle, setChecklistTitle] = useState("");
  const [addMemberId, setAddMemberId] = useState("");

  const isAssigned = task.task_assignments.some(
    (a) => a.user_id === currentUserId
  );
  const canOperateProduction = !isMarketing && (isHeadOfMedia || isAssigned);
  const canAddProductionLinks =
    canOperateProduction && task.status !== "cancelled";
  const overdue = isTaskOverdue(
    task.due_date,
    task.status,
    new Date(),
    task.submitted_for_review_at
  );
  const deadlineIndicator = getDeadlineIndicator(
    task.due_date,
    task.status,
    new Date(),
    task.completed_at,
    task.submitted_for_review_at
  );

  const productionResources = task.resources.filter(
    (r) => r.resource_type !== "reference"
  );
  const referenceResources = task.resources.filter(
    (r) => r.resource_type === "reference"
  );

  const unassignedCreatives = creatives.filter(
    (c) => !task.task_assignments.some((a) => a.user_id === c.id)
  );

  const latestRevisionReview =
    task.reviews.find((r) => r.decision === "revision_requested") ?? null;

  function openEditReviewModal(review: TaskDetail["reviews"][number]) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingReview(review);
    setEditReviewFeedback(review.feedback ?? "");
  }

  async function handleSaveReviewEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingReview) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);

    try {
      const res = await fetch(
        `/api/tasks/${task.id}/reviews/${editingReview.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            feedback: editReviewFeedback.trim(),
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          json.error?.message ?? "Gagal memperbarui catatan revisi."
        );
        return;
      }

      setEditingReview(null);
      setEditReviewFeedback("");
      setSuccessMsg(
        json.meta?.message ?? "Catatan revisi berhasil diperbarui."
      );
      await reloadTask();
    } catch {
      setErrorMsg(
        "Terjadi gangguan jaringan saat memperbarui catatan revisi."
      );
    } finally {
      setBusy(false);
    }
  }

  function canEditOrDeleteResource(resource: TaskResourceRow): boolean {
    if (isHeadOfMedia) return true;
    if (!canOperateProduction) return false;
    return (
      resource.resource_type !== "reference" &&
      resource.added_by === currentUserId
    );
  }

  function openWorkflowModal(type: ActionModalType) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setModalText("");
    setModalUrl("");
    setModalLinks([{ name: "", url: "" }]);
    setActiveModal(type);
  }

  async function reloadTask() {
    const res = await fetch(`/api/tasks/${task.id}`);
    if (res.ok) {
      const json = await res.json();
      setTask(json.data);
    }
    router.refresh();
  }

  async function postWorkflow(
    endpoint: string,
    payload: Record<string, unknown> = {}
  ) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengubah status tugas.");
        return;
      }
      setSuccessMsg(json.meta?.message ?? "Status tugas berhasil diperbarui.");
      setActiveModal(null);
      setModalText("");
      setModalUrl("");
      setModalLinks([{ name: "", url: "" }]);
      await reloadTask();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat memproses workflow.");
    } finally {
      setBusy(false);
    }
  }

  async function handleModalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeModal) return;

    if (activeModal === "submit_review" || activeModal === "resubmit") {
      const cleanedItems = modalLinks
        .map((row) => ({
          name: row.name.trim() || undefined,
          url: row.url.trim(),
        }))
        .filter((row) => row.url.length > 0);

      await postWorkflow(
        activeModal === "submit_review" ? "submit-review" : "resubmit",
        {
          note: modalText.trim() || undefined,
          resource_items: cleanedItems.length > 0 ? cleanedItems : undefined,
        }
      );
    } else if (activeModal === "request_revision") {
      await postWorkflow("request-revision", { feedback: modalText.trim() });
    } else if (activeModal === "management_review") {
      await postWorkflow("management-review", {
        feedback: modalText.trim() || undefined,
        note: modalText.trim() || undefined,
      });
    } else if (activeModal === "approve") {
      await postWorkflow("approve", {
        feedback: modalText.trim() || undefined,
      });
    } else if (activeModal === "complete") {
      await postWorkflow("complete", {
        publication_url: modalUrl.trim() || undefined,
        note: modalText.trim() || undefined,
      });
    } else if (activeModal === "cancel") {
      await postWorkflow("cancel", {
        note: modalText.trim() || undefined,
      });
    } else if (activeModal === "reopen") {
      await postWorkflow("reopen", {
        note: modalText.trim() || undefined,
      });
    }
  }

  async function handleAddChecklist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checklistTitle.trim()) return;
    setErrorMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/checklists`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: checklistTitle.trim(),
        position: task.checklists.length,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Gagal menambah checklist.");
      return;
    }
    setChecklistTitle("");
    await reloadTask();
  }

  async function handleToggleChecklist(id: string, isCompleted: boolean) {
    setErrorMsg(null);
    const res = await fetch(`/api/checklists/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_completed: !isCompleted }),
    });
    if (!res.ok) {
      const json = await res.json();
      setErrorMsg(json.error?.message ?? "Gagal memperbarui checklist.");
      return;
    }
    await reloadTask();
  }

  async function handleDeleteChecklist(id: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/checklists/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setErrorMsg("Gagal menghapus item checklist.");
      return;
    }
    await reloadTask();
  }

  async function handleAddProductionLinks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleaned = productionDraftRows
      .map((row) => ({ name: row.name.trim(), url: row.url.trim() }))
      .filter((row) => row.url.length > 0);

    if (cleaned.length === 0) {
      setErrorMsg("Masukkan minimal satu URL hasil produksi yang valid.");
      return;
    }

    setSavingProductionLinks(true);
    try {
      for (let idx = 0; idx < cleaned.length; idx += 1) {
        const entry = cleaned[idx];
        const fallbackLabel =
          cleaned.length > 1
            ? `Hasil Produksi ${productionResources.length + idx + 1}`
            : "Hasil Produksi";
        const resolvedName = entry.name.length >= 2 ? entry.name : fallbackLabel;
        const resolvedType = /drive\.google\.com/i.test(entry.url)
          ? "google_drive"
          : "external_link";

        const res = await fetch(`/api/tasks/${task.id}/resources`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: resolvedName,
            url: entry.url,
            resource_type: resolvedType,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(
            json.error?.message ?? "Gagal menambahkan tautan hasil produksi."
          );
          await reloadTask();
          return;
        }
      }

      setProductionDraftRows([{ name: "", url: "" }]);
      setSuccessMsg(
        cleaned.length > 1
          ? `${cleaned.length} tautan hasil produksi berhasil ditambahkan.`
          : "Tautan hasil produksi berhasil ditambahkan."
      );
      await reloadTask();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menyimpan tautan.");
    } finally {
      setSavingProductionLinks(false);
    }
  }

  async function handleAddReference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/resources`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: refName.trim(),
        url: refUrl.trim(),
        resource_type: "reference",
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Gagal menambahkan referensi brief.");
      return;
    }
    setRefName("");
    setRefUrl("");
    setSuccessMsg("Referensi brief berhasil ditambahkan.");
    await reloadTask();
  }

  function openEditResourceModal(resource: TaskResourceRow) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingResource(resource);
    setEditResName(resource.name);
    setEditResUrl(resource.url);
  }

  async function handleSaveResourceEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingResource) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);

    try {
      const res = await fetch(
        `/api/tasks/${task.id}/resources/${editingResource.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editResName.trim(),
            url: editResUrl.trim(),
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengubah tautan.");
        return;
      }

      setEditingResource(null);
      setSuccessMsg(json.meta?.message ?? "Tautan berhasil diperbarui.");
      await reloadTask();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat memperbarui tautan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteResource(resourceId: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/resources/${resourceId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setErrorMsg(json.error?.message ?? "Gagal menghapus tautan.");
      return;
    }
    setSuccessMsg("Tautan berhasil dihapus.");
    await reloadTask();
  }

  async function handleAddAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!addMemberId) return;
    setErrorMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_ids: [addMemberId],
        primary_assignee_id:
          task.task_assignments.length === 0 ? addMemberId : undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Gagal menugaskan anggota.");
      return;
    }
    setAddMemberId("");
    await reloadTask();
  }

  async function handleSetPrimary(userId: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/assignments/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_primary: true }),
    });
    if (!res.ok) {
      const json = await res.json();
      setErrorMsg(json.error?.message ?? "Gagal menetapkan PIC utama.");
      return;
    }
    await reloadTask();
  }

  async function handleRemoveAssignment(userId: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/tasks/${task.id}/assignments/${userId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setErrorMsg("Gagal menghapus penugasan.");
      return;
    }
    await reloadTask();
  }

  function openEditTaskModal() {
    setEditTitle(task.title);
    setEditDesc(task.description ?? "");
    setEditPriority(task.priority);
    setEditStartDate(task.start_date ?? "");
    setEditDueDate(toDatetimeLocalValue(task.due_date));
    setEditPublishAt(toDatetimeLocalValue(task.publish_at));
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditOpen(true);
  }

  async function handleSaveTaskEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          priority: editPriority,
          start_date: editStartDate || null,
          due_date: editDueDate ? new Date(editDueDate).toISOString() : null,
          publish_at: editPublishAt
            ? new Date(editPublishAt).toISOString()
            : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan perubahan tugas.");
        return;
      }

      setEditOpen(false);
      setSuccessMsg(json.meta?.message ?? "Detail tugas berhasil diperbarui.");
      await reloadTask();
    } catch {
      setErrorMsg("Koneksi terputus saat memperbarui tugas.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveTask() {
    setErrorMsg(null);
    setBusy(true);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengarsipkan tugas.");
        return;
      }

      setArchiveOpen(false);
      router.push("/tasks");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat mengarsipkan tugas.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/tasks"
          className="text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4"
        >
          Kembali ke tugas produksi
        </Link>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            {task.project ? (
              <Link
                href={`/projects/${task.project.id}`}
                className="text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase hover:underline"
              >
                {task.project.name}
              </Link>
            ) : (
              <span className="inline-flex rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase">
                {formatTaskProjectLabel(null, task.custom_project_label)}
              </span>
            )}
            <h1 className="font-display text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
              {task.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
              {overdue && (
                <span className="rounded-[4px] bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-danger-ink)]">
                  Melewati deadline
                </span>
              )}
              {task.status === "completed" &&
                deadlineIndicator.completionNote && (
                  <span
                    title={deadlineIndicator.detail}
                    className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-xs font-semibold ${
                      deadlineIndicator.completionNote.startsWith("Terlambat")
                        ? "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]"
                        : "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
                    }`}
                  >
                    <WorkspaceIcon name="check" size={12} />
                    <span>{deadlineIndicator.completionNote}</span>
                  </span>
                )}
            </div>
          </div>

          {/* Dedicated workflow action controls matching role + current status */}
          <div className="flex flex-wrap items-center gap-2">
            {task.status === "brief" && canOperateProduction && (
              <button
                type="button"
                disabled={busy}
                onClick={() => postWorkflow("start")}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Mulai produksi
              </button>
            )}

            {task.status === "in_production" && canOperateProduction && (
              <button
                type="button"
                disabled={busy}
                onClick={() => openWorkflowModal("submit_review")}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Kirim untuk QC
              </button>
            )}

            {task.status === "revision" && canOperateProduction && (
              <button
                type="button"
                disabled={busy}
                onClick={() => openWorkflowModal("resubmit")}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Kirim ulang revisi
              </button>
            )}

            {task.status === "revision" && isHeadOfMedia && (
              <>
                {latestRevisionReview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditReviewModal(latestRevisionReview)}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] px-3.5 text-sm font-bold text-[var(--status-danger-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Update revisi
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("management_review")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3.5 text-sm font-bold text-[var(--status-warn-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Review Management
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("approve")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 text-sm font-bold text-[var(--status-ok-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Disetujui
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("complete")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Selesai
                </button>
              </>
            )}

            {task.status === "in_review" && isHeadOfMedia && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("request_revision")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] px-3.5 text-sm font-bold text-[var(--status-danger-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Minta revisi
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("management_review")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3.5 text-sm font-bold text-[var(--status-warn-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Review Management
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("approve")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 text-sm font-bold text-[var(--status-ok-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Disetujui
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("complete")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Selesai
                </button>
              </>
            )}

            {task.status === "management_review" && isHeadOfMedia && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("request_revision")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] px-3.5 text-sm font-bold text-[var(--status-danger-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Minta revisi
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("approve")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 text-sm font-bold text-[var(--status-ok-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Disetujui
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("complete")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Selesai
                </button>
              </>
            )}

            {task.status === "approved" && isHeadOfMedia && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => postWorkflow("ready-to-publish")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Tandai siap tayang
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("complete")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Selesai
                </button>
              </>
            )}

            {task.status === "ready_to_publish" && isHeadOfMedia && (
              <button
                type="button"
                disabled={busy}
                onClick={() => openWorkflowModal("complete")}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Tandai selesai
              </button>
            )}

            {isHeadOfMedia &&
              (task.status === "completed" || task.status === "cancelled") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("reopen")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-ok-ink)] px-4 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Mulai kembali
                </button>
              )}

            {isHeadOfMedia &&
              task.status !== "completed" &&
              task.status !== "cancelled" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openWorkflowModal("cancel")}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Batalkan tugas
                </button>
              )}

            {isHeadOfMedia && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={openEditTaskModal}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Ubah tugas
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setErrorMsg(null);
                    setArchiveOpen(true);
                  }}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Arsipkan
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      {!canOperateProduction && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <span className="font-bold">
            {isMarketing ? "Mode monitoring (Marketing):" : "Mode hanya lihat:"}
          </span>{" "}
          {isMarketing
            ? "Anda dapat memantau seluruh detail, referensi, hasil produksi, checklist, riwayat QC, dan diskusi tugas ini secara hanya lihat."
            : "Anda bukan PIC pada tugas ini, sehingga status produksi, link hasil produksi, checklist pelaksanaan, dan diskusi hanya dapat dilihat."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main content column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Brief */}
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Brief &amp; Kebutuhan Output
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
              {task.description ||
                "Belum ada deskripsi brief tambahan pada tugas ini."}
            </p>
            {task.publication_url && (
              <div className="mt-4 border-t border-[var(--border-default)] pt-3">
                <a
                  href={task.publication_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] underline underline-offset-4"
                >
                  <WorkspaceIcon name="external" size={14} />
                  <span>Tautan publikasi: {task.publication_url}</span>
                </a>
              </div>
            )}
          </section>

          {/* Checklist */}
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Checklist Pelaksanaan (
              {task.checklists.filter((c) => c.is_completed).length}/
              {task.checklists.length})
            </h2>

            {task.checklists.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada item checklist pada tugas ini.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-default)]">
                {task.checklists.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <label
                      className={`flex min-h-10 flex-1 items-center gap-2.5 text-sm ${
                        canOperateProduction
                          ? "cursor-pointer"
                          : "cursor-default"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.is_completed}
                        disabled={!canOperateProduction}
                        onChange={() => {
                          if (canOperateProduction) {
                            void handleToggleChecklist(
                              item.id,
                              item.is_completed
                            );
                          }
                        }}
                        className="h-4 w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span
                        className={
                          item.is_completed
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]"
                        }
                      >
                        {item.title}
                      </span>
                    </label>
                    {canOperateProduction && (
                      <button
                        type="button"
                        onClick={() => handleDeleteChecklist(item.id)}
                        aria-label={`Hapus checklist ${item.title}`}
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                      >
                        Hapus
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {canOperateProduction && (
              <form
                onSubmit={handleAddChecklist}
                className="mt-4 flex flex-col gap-2 sm:flex-row"
              >
                <label htmlFor={checklistInputId} className="visually-hidden">
                  Tambah item checklist baru
                </label>
                <input
                  id={checklistInputId}
                  type="text"
                  minLength={2}
                  placeholder="Tambah langkah pemeriksaan..."
                  value={checklistTitle}
                  onChange={(e) => setChecklistTitle(e.target.value)}
                  className="field-control min-h-11 flex-1"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                >
                  Tambah item
                </button>
              </form>
            )}
          </section>

          {/* Production Preview Links (Multi-link add + edit/delete own links) */}
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Preview &amp; Link Hasil Produksi ({productionResources.length})
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {canAddProductionLinks
                ? "Lampirkan satu atau beberapa tautan Google Drive / preview hasil produksi. Anda juga dapat mengubah atau menghapus tautan yang Anda tambahkan."
                : "Daftar tautan preview dan hasil produksi yang telah dilampirkan oleh PIC."}
            </p>

            {productionResources.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada tautan hasil produksi yang dilampirkan.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-default)]">
                {productionResources.map((resource) => {
                  const canModify = canEditOrDeleteResource(resource);
                  return (
                    <li
                      key={resource.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          <WorkspaceIcon
                            name="external"
                            size={14}
                            className="shrink-0"
                          />
                          <span className="truncate">{resource.name}</span>
                        </a>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {RESOURCE_TYPE_LABELS[resource.resource_type]} ·{" "}
                          {formatDateTime(resource.created_at)}
                        </p>
                      </div>
                      {canModify && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditResourceModal(resource)}
                            className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(resource.id)}
                            className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {canAddProductionLinks && (
              <form
                onSubmit={handleAddProductionLinks}
                className="mt-4 space-y-3 border-t border-[var(--border-default)] pt-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
                    Tambah Link Hasil Produksi ({productionDraftRows.length}/
                    {MAX_PRODUCTION_LINKS})
                  </span>
                  {productionDraftRows.length < MAX_PRODUCTION_LINKS && (
                    <button
                      type="button"
                      onClick={() =>
                        setProductionDraftRows((prev) => [
                          ...prev,
                          { name: "", url: "" },
                        ])
                      }
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                    >
                      <WorkspaceIcon name="plus" size={13} />
                      <span>Tambah baris link</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {productionDraftRows.map((row, idx) => (
                    <div
                      key={`prod-link-row-${idx}`}
                      className="grid gap-2 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <label
                          htmlFor={`prod-link-name-${idx}`}
                          className="visually-hidden"
                        >
                          Nama tautan hasil produksi {idx + 1}
                        </label>
                        <input
                          id={`prod-link-name-${idx}`}
                          type="text"
                          maxLength={200}
                          placeholder={
                            idx === 0
                              ? "Label (opsional, misal: Preview Video)"
                              : `Label link ${idx + 1}`
                          }
                          value={row.name}
                          onChange={(e) =>
                            setProductionDraftRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, name: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="field-control min-h-11"
                        />
                      </div>
                      <div
                        className={
                          productionDraftRows.length > 1
                            ? "sm:col-span-6"
                            : "sm:col-span-8"
                        }
                      >
                        <label
                          htmlFor={`prod-link-url-${idx}`}
                          className="visually-hidden"
                        >
                          URL hasil produksi {idx + 1}
                        </label>
                        <input
                          id={`prod-link-url-${idx}`}
                          type="url"
                          required={idx === 0}
                          placeholder="https://drive.google.com/..."
                          value={row.url}
                          onChange={(e) =>
                            setProductionDraftRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, url: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="field-control min-h-11"
                        />
                      </div>
                      {productionDraftRows.length > 1 && (
                        <div className="sm:col-span-2">
                          <button
                            type="button"
                            onClick={() =>
                              setProductionDraftRows((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-2 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)]"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={savingProductionLinks}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingProductionLinks
                      ? "Menyimpan tautan..."
                      : "Simpan link hasil produksi"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Brief References (Head of Media only write) */}
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Referensi Brief ({referenceResources.length})
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {isHeadOfMedia
                ? "Tautan moodboard, panduan brief, atau bahan mentah khusus dari Head of Media."
                : "Daftar tautan referensi brief yang disiapkan khusus oleh Head of Media."}
            </p>

            {referenceResources.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada tautan referensi brief yang dilampirkan.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-default)]">
                {referenceResources.map((resource) => (
                  <li
                    key={resource.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        <WorkspaceIcon
                          name="external"
                          size={14}
                          className="shrink-0"
                        />
                        <span className="truncate">{resource.name}</span>
                      </a>
                      <p className="text-xs text-[var(--text-muted)]">
                        {RESOURCE_TYPE_LABELS[resource.resource_type]} ·{" "}
                        {formatDateTime(resource.created_at)}
                      </p>
                    </div>
                    {isHeadOfMedia && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditResourceModal(resource)}
                          className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteResource(resource.id)}
                          className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isHeadOfMedia && (
              <form
                onSubmit={handleAddReference}
                className="mt-4 grid gap-2 border-t border-[var(--border-default)] pt-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label htmlFor={refNameId} className="visually-hidden">
                    Nama referensi brief
                  </label>
                  <input
                    id={refNameId}
                    type="text"
                    required
                    minLength={2}
                    placeholder="Nama dokumen / referensi brief"
                    value={refName}
                    onChange={(e) => setRefName(e.target.value)}
                    className="field-control min-h-11"
                  />
                </div>
                <div className="sm:col-span-7">
                  <label htmlFor={refUrlId} className="visually-hidden">
                    URL referensi brief
                  </label>
                  <input
                    id={refUrlId}
                    type="url"
                    required
                    placeholder="https://drive.google.com/..."
                    value={refUrl}
                    onChange={(e) => setRefUrl(e.target.value)}
                    className="field-control min-h-11"
                  />
                </div>
                <div className="sm:col-span-12">
                  <button
                    type="submit"
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                  >
                    Simpan tautan referensi
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Direct File Uploads (Storage) & Task Comments */}
          <TaskCollaborationPanels
            taskId={task.id}
            comments={task.comments ?? []}
            files={task.files ?? []}
            migrationPending={Boolean(task.collaboration_migration_pending)}
            currentUserId={currentUserId}
            isHeadOfMedia={isHeadOfMedia}
            canComment={canOperateProduction}
            onChanged={reloadTask}
          />

          {/* QC Review History */}
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Riwayat QC &amp; Keputusan ({task.reviews.length})
            </h2>
            {task.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada pemeriksaan QC dari Head of Media.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {task.reviews.map((review) => {
                  const badge = getReviewDecisionBadge(review.decision);
                  return (
                    <li
                      key={review.id}
                      className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-[4px] px-2 py-0.5 text-xs font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            {review.reviewer?.full_name ?? "Head of Media"} ·{" "}
                            {formatDateTime(review.reviewed_at)}
                            {review.updated_at
                              ? ` · Diperbarui ${formatDateTime(review.updated_at)}`
                              : ""}
                          </span>
                        </div>
                        {isHeadOfMedia &&
                          review.decision === "revision_requested" && (
                            <button
                              type="button"
                              onClick={() => openEditReviewModal(review)}
                              className="inline-flex min-h-9 cursor-pointer items-center rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                            >
                              Ubah
                            </button>
                          )}
                      </div>
                      {review.feedback && (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--text-primary)]">
                          {review.feedback}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Metadata & History Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Jadwal Produksi
            </h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Mulai</dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {formatDate(task.start_date)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Deadline</dt>
                <dd
                  className={`font-semibold ${
                    overdue
                      ? "text-[var(--status-danger-ink)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {formatDateTime(task.due_date)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Target tayang</dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {formatDateTime(task.publish_at)}
                </dd>
              </div>
              {task.completed_at && (
                <div className="flex flex-col gap-1 border-t border-[var(--border-default)] pt-2.5">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Selesai pada</dt>
                    <dd className="font-semibold text-[var(--status-ok-ink)]">
                      {formatDateTime(task.completed_at)}
                    </dd>
                  </div>
                  {deadlineIndicator.completionNote && (
                    <p
                      className={`text-right text-xs font-semibold ${
                        deadlineIndicator.completionNote.startsWith("Terlambat")
                          ? "text-[var(--status-warn-ink)]"
                          : "text-[var(--status-ok-ink)]"
                      }`}
                    >
                      {deadlineIndicator.detail}
                    </p>
                  )}
                </div>
              )}
            </dl>
          </section>

          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              PIC &amp; Penugasan
            </h2>
            {task.task_assignments.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada PIC ditugaskan.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {task.task_assignments.map((assignee) => (
                  <li
                    key={assignee.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-default)] p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <AvatarChip
                        name={assignee.profile?.full_name ?? "?"}
                        avatarUrl={assignee.profile?.avatar_url}
                        isPrimary={assignee.is_primary}
                      />
                      <div>
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {assignee.profile?.full_name ?? "Anggota"}
                        </p>
                        {assignee.is_primary && (
                          <span className="text-[11px] font-semibold text-[var(--brand-khaki)]">
                            PIC Utama
                          </span>
                        )}
                      </div>
                    </div>

                    {isHeadOfMedia && (
                      <div className="flex items-center gap-1.5">
                        {!assignee.is_primary && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(assignee.user_id)}
                            className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] border border-[var(--border-default)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                          >
                            Set Utama
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveAssignment(assignee.user_id)
                          }
                          className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] px-2.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                        >
                          Lepas
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isHeadOfMedia && unassignedCreatives.length > 0 && (
              <form
                onSubmit={handleAddAssignment}
                className="mt-4 flex gap-2 border-t border-[var(--border-default)] pt-3"
              >
                <label htmlFor={assignSelectId} className="visually-hidden">
                  Tambahkan PIC baru
                </label>
                <select
                  id={assignSelectId}
                  value={addMemberId}
                  onChange={(e) => setAddMemberId(e.target.value)}
                  className="field-control min-h-11 flex-1"
                >
                  <option value="">Tambah anggota...</option>
                  {unassignedCreatives.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name}
                      {member.role === "head_of_media"
                        ? " (Head of Media)"
                        : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!addMemberId}
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-3 text-xs font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Tugaskan
                </button>
              </form>
            )}
          </section>

          <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Riwayat Status ({task.status_history.length})
            </h2>
            {task.status_history.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-muted)]">
                Belum ada riwayat perubahan status.
              </p>
            ) : (
              <ol className="mt-3 space-y-3 text-xs">
                {task.status_history.map((item) => (
                  <li
                    key={item.id}
                    className="border-l-2 border-[var(--border-strong)] pl-3"
                  >
                    <p className="font-bold text-[var(--text-primary)]">
                      {item.from_status
                        ? `${TASK_STATUS_LABELS[item.from_status]} ke ${TASK_STATUS_LABELS[item.to_status]}`
                        : TASK_STATUS_LABELS[item.to_status]}
                    </p>
                    <p className="mt-0.5 text-[var(--text-muted)]">
                      {item.actor?.full_name ?? "Sistem"} ·{" "}
                      {formatDateTime(item.created_at)}
                    </p>
                    {item.note && (
                      <p className="mt-1 text-[var(--text-primary)]">
                        {item.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>

      {/* Workflow transition modal */}
      <ModalDialog
        open={activeModal !== null}
        onClose={() => {
          setActiveModal(null);
          setModalText("");
          setModalUrl("");
          setModalLinks([{ name: "", url: "" }]);
        }}
        title={
          activeModal === "submit_review"
            ? "Kirim Materi untuk QC"
            : activeModal === "resubmit"
              ? "Kirim Ulang Hasil Revisi"
              : activeModal === "request_revision"
                ? "Minta Revisi Materi"
                : activeModal === "management_review"
                  ? "Teruskan ke Review Management"
                  : activeModal === "approve"
                    ? "Setujui Materi (Disetujui)"
                    : activeModal === "complete"
                      ? "Tandai Tugas Selesai"
                      : activeModal === "reopen"
                        ? "Mulai Kembali Tugas"
                        : "Batalkan Tugas"
        }
      >
        <form onSubmit={handleModalSubmit} className="space-y-4">
          {(activeModal === "submit_review" || activeModal === "resubmit") && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Link hasil produksi / preview (opsional, maks{" "}
                  {MAX_PRODUCTION_LINKS})
                </span>
                {modalLinks.length < MAX_PRODUCTION_LINKS && (
                  <button
                    type="button"
                    onClick={() =>
                      setModalLinks((prev) => [...prev, { name: "", url: "" }])
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                  >
                    <WorkspaceIcon name="plus" size={13} />
                    <span>Tambah link</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {modalLinks.map((row, idx) => (
                  <div
                    key={`modal-link-${idx}`}
                    className="grid gap-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-4">
                      <label
                        htmlFor={`modal-link-name-${idx}`}
                        className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        Label (opsional)
                      </label>
                      <input
                        id={`modal-link-name-${idx}`}
                        type="text"
                        maxLength={200}
                        placeholder={
                          idx === 0 ? "Contoh: Draft Video" : `Draft ${idx + 1}`
                        }
                        value={row.name}
                        onChange={(e) =>
                          setModalLinks((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, name: e.target.value }
                                : item
                            )
                          )
                        }
                        className="field-control min-h-11 bg-[var(--bg-surface)]"
                      />
                    </div>
                    <div
                      className={
                        modalLinks.length > 1 ? "sm:col-span-6" : "sm:col-span-8"
                      }
                    >
                      <label
                        htmlFor={`modal-link-url-${idx}`}
                        className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        URL Google Drive / Preview {idx + 1}
                      </label>
                      <input
                        id={`modal-link-url-${idx}`}
                        type="url"
                        placeholder="https://drive.google.com/..."
                        value={row.url}
                        onChange={(e) =>
                          setModalLinks((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, url: e.target.value }
                                : item
                            )
                          )
                        }
                        className="field-control min-h-11 bg-[var(--bg-surface)]"
                      />
                    </div>
                    {modalLinks.length > 1 && (
                      <div className="flex items-end sm:col-span-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModalLinks((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)]"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeModal === "complete" && (
            <div>
              <label
                htmlFor={modalUrlId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                URL hasil publikasi (opsional)
              </label>
              <input
                id={modalUrlId}
                type="url"
                placeholder="https://..."
                value={modalUrl}
                onChange={(e) => setModalUrl(e.target.value)}
                className="field-control min-h-11"
              />
            </div>
          )}

          <div>
            <label
              htmlFor={modalTextId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              {activeModal === "request_revision"
                ? "Feedback revisi (wajib diisi)"
                : activeModal === "management_review"
                  ? "Catatan untuk Review Management (opsional)"
                  : activeModal === "approve"
                    ? "Catatan approval (opsional)"
                    : activeModal === "reopen"
                      ? "Alasan memulai kembali tugas (opsional)"
                      : "Catatan tambahan (opsional)"}
            </label>
            <textarea
              id={modalTextId}
              rows={4}
              required={activeModal === "request_revision"}
              minLength={activeModal === "request_revision" ? 3 : undefined}
              placeholder={
                activeModal === "request_revision"
                  ? "Tuliskan bagian spesifik yang perlu diperbaiki tim kreatif..."
                  : activeModal === "reopen"
                    ? "Contoh: Ada penyesuaian konten tambahan dari klien..."
                    : "Tambahkan ringkasan singkat jika diperlukan..."
              }
              value={modalText}
              onChange={(e) => setModalText(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Memproses..." : "Konfirmasi"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Revision Feedback Modal (Head of Media) */}
      <ModalDialog
        open={editingReview !== null}
        onClose={() => setEditingReview(null)}
        title="Update Catatan Revisi"
        description="Perbarui instruksi atau tambahan permintaan revisi. PIC tugas akan menerima notifikasi pembaruan ini."
      >
        <form onSubmit={handleSaveReviewEdit} className="space-y-4">
          <div>
            <label
              htmlFor={editReviewFeedbackId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Catatan revisi (wajib diisi)
            </label>
            <textarea
              id={editReviewFeedbackId}
              rows={5}
              required
              minLength={3}
              maxLength={5000}
              placeholder="Tuliskan poin revisi atau tambahan permintaan untuk tim kreatif..."
              value={editReviewFeedback}
              onChange={(e) => setEditReviewFeedback(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingReview(null)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan revisi"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Resource Link Modal */}
      <ModalDialog
        open={editingResource !== null}
        onClose={() => setEditingResource(null)}
        title="Ubah Tautan"
        description="Perbarui nama atau URL tautan hasil produksi Anda."
      >
        <form onSubmit={handleSaveResourceEdit} className="space-y-4">
          <div>
            <label
              htmlFor={editResNameId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Nama tautan
            </label>
            <input
              id={editResNameId}
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={editResName}
              onChange={(e) => setEditResName(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={editResUrlId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              URL tautan
            </label>
            <input
              id={editResUrlId}
              type="url"
              required
              placeholder="https://drive.google.com/..."
              value={editResUrl}
              onChange={(e) => setEditResUrl(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingResource(null)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit task modal (Head of Media) */}
      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Ubah Detail Tugas"
        description="Perbarui judul, brief, prioritas, atau jadwal produksi. Status workflow tetap diubah lewat tombol aksi QC."
      >
        <form onSubmit={handleSaveTaskEdit} className="space-y-4">
          <div>
            <label
              htmlFor={editTitleId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Judul output / kebutuhan
            </label>
            <input
              id={editTitleId}
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={editDescId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Brief &amp; catatan produksi
            </label>
            <textarea
              id={editDescId}
              rows={4}
              maxLength={5000}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={editPriorityId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Prioritas
              </label>
              <select
                id={editPriorityId}
                value={editPriority}
                onChange={(e) =>
                  setEditPriority(e.target.value as TaskPriority)
                }
                className="field-control min-h-11"
              >
                {TASK_PRIORITIES.map((item) => (
                  <option key={item} value={item}>
                    {TASK_PRIORITY_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={editStartId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Tanggal mulai
              </label>
              <input
                id={editStartId}
                type="date"
                value={editStartDate}
                onChange={(e) => setEditStartDate(e.target.value)}
                className="field-control min-h-11"
              />
            </div>

            <div>
              <label
                htmlFor={editDueId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Deadline produksi
              </label>
              <input
                id={editDueId}
                type="datetime-local"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="field-control min-h-11"
              />
            </div>

            <div>
              <label
                htmlFor={editPublishId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Target tayang
              </label>
              <input
                id={editPublishId}
                type="datetime-local"
                value={editPublishAt}
                onChange={(e) => setEditPublishAt(e.target.value)}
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
              disabled={busy}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Archive task confirmation modal */}
      <ModalDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Arsipkan Tugas"
        description="Tugas yang diarsipkan akan dikeluarkan dari board produksi aktif, namun tetap tercatat di riwayat audit."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)]">
            Yakin ingin mengarsipkan tugas <strong>{task.title}</strong>?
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
              disabled={busy}
              onClick={handleArchiveTask}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--status-danger-ink)] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Mengarsipkan..." : "Ya, arsipkan tugas"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
