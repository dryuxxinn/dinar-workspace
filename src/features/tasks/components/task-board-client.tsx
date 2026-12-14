"use client";

import { useId, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showWorkspaceToast } from "@/components/ui/workspace-toast";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from "@/lib/constants/workspace";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { buildTasksCsv, triggerCsvDownload } from "@/lib/utils/csv";
import { getDeadlineIndicator } from "@/features/tasks/utils/deadline-indicator";
import {
  formatTaskProjectLabel,
  isRequestTask,
  REQUEST_PROJECT_OPTION_VALUE,
} from "@/features/tasks/utils/project-label";
import {
  isTaskAssignedToUser,
  sortTasksForUser,
} from "@/features/tasks/utils/task-sort";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import {
  composeBriefFromTemplate,
  parseTemplateChecklists,
} from "@/features/brief-templates/schemas/brief-template.schema";
import type { TaskListItem } from "@/features/tasks";
import type {
  BriefTemplateRow,
  ProfileRow,
  ProjectRow,
  TaskPriority,
} from "@/types/database.types";

interface TaskBoardClientProps {
  initialTasks: TaskListItem[];
  projects: Pick<ProjectRow, "id" | "name">[];
  creatives: Array<
    Pick<ProfileRow, "id" | "full_name" | "email"> & {
      role?: ProfileRow["role"];
    }
  >;
  briefTemplates?: BriefTemplateRow[];
  isHeadOfMedia: boolean;
  canCreateTask?: boolean;
  currentUserId?: string;
  currentUserName?: string;
  defaultOpenCreate?: boolean;
  defaultProjectId?: string;
  defaultTemplateId?: string;
  initialStatusFilter?: string;
}

export function TaskBoardClient({
  initialTasks,
  projects,
  creatives,
  briefTemplates = [],
  isHeadOfMedia,
  canCreateTask = true,
  currentUserId,
  currentUserName,
  defaultOpenCreate = false,
  defaultProjectId = "",
  defaultTemplateId = "",
  initialStatusFilter = "all",
}: TaskBoardClientProps) {
  const router = useRouter();
  const searchId = useId();
  const projectFilterId = useId();
  const statusFilterId = useId();
  const priorityFilterId = useId();
  const templateSelectId = useId();
  const titleId = useId();
  const formProjectId = useId();
  const formCustomProjectId = useId();
  const formCustomProjectHelpId = useId();
  const formDescId = useId();
  const formPriorityId = useId();
  const formStartId = useId();
  const formDueId = useId();
  const formPublishId = useId();

  const initialTemplate = briefTemplates.find((t) => t.id === defaultTemplateId);
  const defaultProjectSelection =
    defaultProjectId ||
    (isHeadOfMedia
      ? projects[0]?.id ?? REQUEST_PROJECT_OPTION_VALUE
      : REQUEST_PROJECT_OPTION_VALUE);

  const [tasks, setTasks] = useState<TaskListItem[]>(initialTasks);
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(
    initialStatusFilter !== "all"
  );
  const [downloadingDraftKey, setDownloadingDraftKey] = useState<string | null>(
    null
  );

  const [createOpen, setCreateOpen] = useState(defaultOpenCreate);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick View modal state
  const [quickViewTask, setQuickViewTask] = useState<TaskListItem | null>(null);
  const [quickActionBusy, setQuickActionBusy] = useState(false);
  const [quickActionError, setQuickActionError] = useState<string | null>(null);
  const [quickActionSuccess, setQuickActionSuccess] = useState<string | null>(null);
  const [quickSubmitMode, setQuickSubmitMode] = useState<
    "submit_review" | "resubmit" | null
  >(null);
  const [quickNote, setQuickNote] = useState("");
  const [quickLinks, setQuickLinks] = useState<Array<{ name: string; url: string }>>([
    { name: "", url: "" },
  ]);

  const [selectedTemplateId, setSelectedTemplateId] = useState(
    initialTemplate?.id ?? ""
  );
  const [projectId, setProjectId] = useState(defaultProjectSelection);
  const [customProjectLabel, setCustomProjectLabel] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState(
    initialTemplate ? composeBriefFromTemplate(initialTemplate) : ""
  );
  const [priority, setPriority] = useState<TaskPriority>(
    initialTemplate?.default_priority ?? "medium"
  );
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [publishAt, setPublishAt] = useState("");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [primaryAssigneeId, setPrimaryAssigneeId] = useState<string>("");

  const isRequestSelection = projectId === REQUEST_PROJECT_OPTION_VALUE;
  const activeTemplate = briefTemplates.find((t) => t.id === selectedTemplateId);
  const templateChecklists = activeTemplate
    ? parseTemplateChecklists(activeTemplate.default_checklists)
    : [];

  function handleSelectTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const tpl = briefTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setDescription(composeBriefFromTemplate(tpl));
    setPriority(tpl.default_priority);
  }

  const filtered = sortTasksForUser(
    tasks.filter((task) => {
      const q = search.trim().toLowerCase();
      const projectLabel = formatTaskProjectLabel(
        task.project?.name,
        task.custom_project_label
      ).toLowerCase();
      const matchSearch =
        !q ||
        task.title.toLowerCase().includes(q) ||
        projectLabel.includes(q) ||
        (task.latest_draft?.label.toLowerCase().includes(q) ?? false) ||
        task.task_assignments.some((a) =>
          a.profile?.full_name.toLowerCase().includes(q)
        );
      const matchProject =
        projectFilter === "all" ||
        (projectFilter === REQUEST_PROJECT_OPTION_VALUE
          ? isRequestTask(task)
          : task.project_id === projectFilter);
      const matchStatus = statusFilter === "all" || task.status === statusFilter;
      const matchPriority =
        priorityFilter === "all" || task.priority === priorityFilter;
      return matchSearch && matchProject && matchStatus && matchPriority;
    }),
    currentUserId
  );

  const hasTeammateTasks =
    !isHeadOfMedia &&
    canCreateTask &&
    Boolean(currentUserId) &&
    tasks.some((task) => !isTaskAssignedToUser(task, currentUserId));

  const activeFilterCount =
    (projectFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0);

  async function handleOpenDraftFile(taskId: string, fileId: string) {
    const key = `${taskId}:${fileId}`;
    setDownloadingDraftKey(key);
    setErrorMsg(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/files/${fileId}`);
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json?.data?.url) {
        setErrorMsg(
          json?.error?.message ?? "Gagal membuka file draft terakhir."
        );
        return;
      }
      window.open(json.data.url, "_blank", "noopener,noreferrer");
    } catch {
      setErrorMsg("Koneksi terputus saat membuka file draft terakhir.");
    } finally {
      setDownloadingDraftKey(null);
    }
  }

  function toggleAssignee(userId: string) {
    setSelectedAssignees((prev) => {
      const exists = prev.includes(userId);
      const next = exists ? prev.filter((id) => id !== userId) : [...prev, userId];
      if (exists && primaryAssigneeId === userId) {
        setPrimaryAssigneeId(next[0] ?? "");
      } else if (!exists && next.length === 1) {
        setPrimaryAssigneeId(userId);
      }
      return next;
    });
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    const isRequest = projectId === REQUEST_PROJECT_OPTION_VALUE;
    if (!isRequest && !projectId) {
      setErrorMsg("Pilih proyek terkait atau pilih Request (di luar proyek).");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: isRequest ? null : projectId,
          custom_project_label: isRequest
            ? customProjectLabel.trim() || null
            : null,
          title,
          description: description.trim() || null,
          priority,
          start_date: startDate || null,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          publish_at: publishAt ? new Date(publishAt).toISOString() : null,
          ...(isHeadOfMedia
            ? {
                assignee_ids:
                  selectedAssignees.length > 0 ? selectedAssignees : undefined,
                primary_assignee_id:
                  selectedAssignees.length > 0 && primaryAssigneeId
                    ? primaryAssigneeId
                    : null,
              }
            : {}),
        }),
      });

      const json = await response.json();
      if (!response.ok) {
        setErrorMsg(json.error?.message ?? "Gagal membuat tugas produksi.");
        return;
      }

      const createdTaskId: string | undefined = json.data?.id;
      if (isHeadOfMedia && createdTaskId && templateChecklists.length > 0) {
        await Promise.all(
          templateChecklists.map((itemTitle, index) =>
            fetch(`/api/tasks/${createdTaskId}/checklists`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: itemTitle, position: index }),
            })
          )
        );
      }

      const refreshed = await fetch("/api/tasks?page=1&limit=100");
      if (refreshed.ok) {
        const listJson = await refreshed.json();
        setTasks(listJson.data ?? []);
      }

      const createdTitle = title.trim();
      setSelectedTemplateId("");
      setProjectId(defaultProjectSelection);
      setCustomProjectLabel("");
      setTitle("");
      setDescription("");
      setPriority("medium");
      setStartDate("");
      setDueDate("");
      setPublishAt("");
      setSelectedAssignees([]);
      setPrimaryAssigneeId("");
      setCreateOpen(false);
      showWorkspaceToast({
        title: "Tugas produksi berhasil dibuat",
        description: createdTitle,
      });
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat membuat tugas.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetFilters() {
    setSearch("");
    setProjectFilter("all");
    setStatusFilter("all");
    setPriorityFilter("all");
  }

  function openQuickView(task: TaskListItem) {
    setQuickActionError(null);
    setQuickActionSuccess(null);
    setQuickSubmitMode(null);
    setQuickNote("");
    setQuickLinks([{ name: "", url: "" }]);
    setQuickViewTask(task);
  }

  async function runQuickWorkflow(
    task: TaskListItem,
    endpoint: "start" | "submit-review" | "resubmit",
    payload: Record<string, unknown> = {}
  ) {
    setQuickActionError(null);
    setQuickActionSuccess(null);
    setQuickActionBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuickActionError(
          json?.error?.message ?? "Gagal memperbarui status tugas."
        );
        return;
      }

      const updatedRow = json?.data as Partial<TaskListItem> | undefined;
      const mergedTask: TaskListItem = {
        ...task,
        ...(updatedRow ?? {}),
      };

      const messageText =
        json?.meta?.message ?? "Status tugas berhasil diperbarui.";
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? mergedTask : item))
      );
      setQuickViewTask(mergedTask);
      setQuickSubmitMode(null);
      setQuickNote("");
      setQuickLinks([{ name: "", url: "" }]);
      setQuickActionSuccess(messageText);
      showWorkspaceToast({
        title: messageText,
        description: mergedTask.title,
      });
      router.refresh();
    } catch {
      setQuickActionError("Terjadi gangguan jaringan saat memproses aksi.");
    } finally {
      setQuickActionBusy(false);
    }
  }

  function handleExportCsv() {
    const csv = buildTasksCsv(filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`dinarkr-tasks-${stamp}.csv`, csv);
    showWorkspaceToast({
      title: "File CSV berhasil diunduh",
      description: `${filtered.length} baris tugas diekspor.`,
      variant: "info",
    });
  }

  return (
    <div className="space-y-6">
      <div
        style={{ "--stagger": 0 } as CSSProperties}
        className="pop-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Tugas Produksi
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Tugas Produksi ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Klik judul tugas untuk membuka ringkasan brief dan aksi cepat, atau lanjut ke detail lengkap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!canCreateTask && (
            <span className="inline-flex h-11 items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-muted)]">
              Mode monitoring (Hanya lihat)
            </span>
          )}

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Export CSV
          </button>

          {canCreateTask && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setCreateOpen(true);
              }}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] hover:opacity-90 active:scale-[0.985]"
            >
              <WorkspaceIcon name="plus" size={16} />
              <span>Tambah tugas</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {/* Compact 1-bar search + collapsible Filter options */}
      <div
        style={{ "--stagger": 1 } as CSSProperties}
        className="bento-card pop-in rounded-[18px] p-4"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <label htmlFor={searchId} className="visually-hidden">
              Cari tugas
            </label>
            <input
              id={searchId}
              type="search"
              enterKeyHint="search"
              placeholder="Cari tugas, proyek, asal request, PIC, atau nama draft..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((prev) => !prev)}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-[6px] border px-4 text-xs font-bold transition-colors ${
                filterOpen || activeFilterCount > 0
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {(activeFilterCount > 0 || search.trim().length > 0) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {filterOpen && (
          <div className="mt-3 grid gap-3 border-t border-[var(--border-default)] pt-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor={projectFilterId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Proyek
              </label>
              <select
                id={projectFilterId}
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="all">Semua proyek</option>
                <option value={REQUEST_PROJECT_OPTION_VALUE}>
                  Request (di luar proyek)
                </option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={statusFilterId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Status
              </label>
              <select
                id={statusFilterId}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="all">Semua status</option>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={priorityFilterId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Prioritas
              </label>
              <select
                id={priorityFilterId}
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="all">Semua prioritas</option>
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada tugas yang cocok"
          description={
            tasks.length === 0
              ? canCreateTask
                ? "Buat tugas atau Request pertama dari tombol Tambah tugas di kanan atas."
                : "Belum ada tugas produksi aktif di workspace saat ini."
              : "Ubah kata kunci pencarian atau klik Reset untuk menampilkan seluruh tugas."
          }
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabel tugas produksi"
          style={{ "--stagger": 2 } as CSSProperties}
          className="pop-in table-wrapper"
        >
          <table className="data-table">
            <caption className="visually-hidden">
              Daftar tugas produksi DinarKR Media Workspace
            </caption>
            <thead>
              <tr>
                <th scope="col">Output / Kebutuhan</th>
                <th scope="col">PIC</th>
                <th scope="col">Status</th>
                <th scope="col">Prioritas</th>
                <th scope="col">Deadline</th>
                <th scope="col">Batas waktu</th>
                <th scope="col">Draft terakhir</th>
                <th scope="col">Target Tayang</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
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
                const sortedAssignees = [...task.task_assignments].sort(
                  (a, b) => Number(b.is_primary) - Number(a.is_primary)
                );
                const draft = task.latest_draft ?? null;
                const draftKey = draft ? `${task.id}:${draft.id}` : "";
                const projectLabel = formatTaskProjectLabel(
                  task.project?.name,
                  task.custom_project_label
                );
                const isOwnTask = isTaskAssignedToUser(task, currentUserId);

                return (
                  <tr key={task.id}>
                    <th scope="row">
                      <button
                        type="button"
                        onClick={() => openQuickView(task)}
                        className="cursor-pointer text-left font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                      >
                        {task.title}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        {isRequestTask(task) ? (
                          <span className="inline-flex items-center rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--brand-khaki)]">
                            {projectLabel}
                          </span>
                        ) : (
                          <span>{projectLabel}</span>
                        )}
                        {hasTeammateTasks && (
                          <span
                            className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold ${
                              isOwnTask
                                ? "bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]"
                                : "border border-[var(--border-default)] text-[var(--text-muted)]"
                            }`}
                          >
                            {isOwnTask ? "Tugas Anda" : "Tim lain"}
                          </span>
                        )}
                      </div>
                    </th>
                    <td data-label="PIC">
                      {sortedAssignees.length === 0 ? (
                        <span className="text-xs text-[var(--text-muted)]">
                          Belum ditentukan
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {sortedAssignees.map((assignee) =>
                            assignee.profile ? (
                              <span
                                key={assignee.id}
                                className="inline-flex items-center gap-1.5"
                              >
                                <AvatarChip
                                  name={assignee.profile.full_name}
                                  avatarUrl={assignee.profile.avatar_url}
                                  isPrimary={assignee.is_primary}
                                />
                                <span className="text-xs font-medium">
                                  {assignee.profile.full_name}
                                  {assignee.is_primary ? " (Utama)" : ""}
                                </span>
                              </span>
                            ) : null
                          )}
                        </div>
                      )}
                    </td>
                    <td data-label="Status">
                      <TaskStatusBadge status={task.status} />
                    </td>
                    <td data-label="Prioritas">
                      <TaskPriorityBadge priority={task.priority} />
                    </td>
                    <td data-label="Deadline">
                      <span
                        className={`whitespace-nowrap text-xs font-semibold ${
                          overdue
                            ? "text-[var(--status-danger-ink)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {formatDate(task.due_date)}
                      </span>
                    </td>
                    <td data-label="Batas waktu">
                      {deadlineIndicator.kind === "completed" ? (
                        <div className="space-y-0.5">
                          <span
                            title={deadlineIndicator.detail}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-[4px] bg-[var(--status-ok-bg)] px-2 py-1 text-xs font-bold text-[var(--status-ok-ink)]"
                          >
                            <WorkspaceIcon name="check" size={13} />
                            <span>{deadlineIndicator.label}</span>
                          </span>
                          {deadlineIndicator.completionNote && (
                            <p
                              title={deadlineIndicator.detail}
                              className={`text-[11px] font-semibold whitespace-nowrap ${
                                deadlineIndicator.completionNote.startsWith(
                                  "Terlambat"
                                )
                                  ? "text-[var(--status-warn-ink)]"
                                  : "text-[var(--status-ok-ink)]"
                              }`}
                            >
                              {deadlineIndicator.completionNote}
                            </p>
                          )}
                        </div>
                      ) : deadlineIndicator.kind === "overdue" ? (
                        <span
                          title={deadlineIndicator.detail}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-[4px] bg-[var(--status-danger-bg)] px-2 py-1 text-xs font-bold text-[var(--status-danger-ink)]"
                        >
                          <WorkspaceIcon name="close" size={13} />
                          <span>{deadlineIndicator.label}</span>
                        </span>
                      ) : deadlineIndicator.kind === "red" ? (
                        <span
                          title={deadlineIndicator.detail}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[var(--status-danger-bg)] px-2 py-1 text-xs font-bold text-[var(--status-danger-ink)]"
                        >
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full bg-[var(--status-danger-ink)]"
                          />
                          <span>{deadlineIndicator.label}</span>
                        </span>
                      ) : deadlineIndicator.kind === "yellow" ? (
                        <span
                          title={deadlineIndicator.detail}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[var(--status-warn-bg)] px-2 py-1 text-xs font-bold text-[var(--status-warn-ink)]"
                        >
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full bg-[var(--status-warn-ink)]"
                          />
                          <span>{deadlineIndicator.label}</span>
                        </span>
                      ) : deadlineIndicator.kind === "green" ? (
                        <span
                          title={deadlineIndicator.detail}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[var(--status-ok-bg)] px-2 py-1 text-xs font-bold text-[var(--status-ok-ink)]"
                        >
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full bg-[var(--status-ok-ink)]"
                          />
                          <span>{deadlineIndicator.label}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">
                          {deadlineIndicator.label}
                        </span>
                      )}
                    </td>
                    <td data-label="Draft terakhir">
                      {!draft ? (
                        <span className="text-xs text-[var(--text-muted)]">
                          Belum ada draft
                        </span>
                      ) : draft.kind === "resource" && draft.url ? (
                        <div className="min-w-0 max-w-[200px]">
                          <a
                            href={draft.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                          >
                            <WorkspaceIcon
                              name="external"
                              size={12}
                              className="shrink-0"
                            />
                            <span className="truncate">{draft.label}</span>
                          </a>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                            <span>{formatDate(draft.created_at)}</span>
                            {draft.total_links && draft.total_links > 1 && (
                              <span className="rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--brand-khaki)]">
                                +{draft.total_links - 1} link lainnya
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0 max-w-[200px]">
                          <button
                            type="button"
                            disabled={downloadingDraftKey === draftKey}
                            onClick={() =>
                              handleOpenDraftFile(task.id, draft.id)
                            }
                            className="inline-flex max-w-full cursor-pointer items-center gap-1 text-left text-xs font-semibold text-[var(--brand-primary)] hover:underline disabled:opacity-60"
                          >
                            <span className="truncate">
                              {downloadingDraftKey === draftKey
                                ? "Membuka..."
                                : draft.label}
                            </span>
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                            <span>{formatDate(draft.created_at)}</span>
                            {draft.total_links && draft.total_links > 1 && (
                              <span className="rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--brand-khaki)]">
                                +{draft.total_links - 1} link lainnya
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </td>
                    <td data-label="Target Tayang">
                      <span className="whitespace-nowrap text-xs text-[var(--text-muted)]">
                        {formatDate(task.publish_at)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ModalDialog
        open={createOpen && canCreateTask}
        onClose={() => setCreateOpen(false)}
        title="Tambah Tugas Produksi"
        description={
          isHeadOfMedia
            ? "Tugas baru akan dimulai pada status Brief dan otomatis mengirim notifikasi ke PIC yang ditugaskan."
            : "Tugas baru akan dimulai pada status Brief dengan Anda otomatis sebagai PIC Utama, dan Head of Media akan menerima notifikasi."
        }
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          {isHeadOfMedia && briefTemplates.length > 0 && (
            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <label
                htmlFor={templateSelectId}
                className="mb-1 block text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase"
              >
                Gunakan Template Brief (opsional)
              </label>
              <select
                id={templateSelectId}
                name="template_id"
                value={selectedTemplateId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
                className="field-control min-h-11"
              >
                <option value="">Tulis brief manual tanpa template</option>
                {briefTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    [{tpl.category}] {tpl.name}
                  </option>
                ))}
              </select>
              {templateChecklists.length > 0 && (
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  {templateChecklists.length} item checklist default akan otomatis ditambahkan saat tugas disimpan.
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label
                htmlFor={formProjectId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Proyek terkait
              </label>
              <select
                id={formProjectId}
                name="project_id"
                required
                value={projectId}
                onChange={(e) => {
                  const next = e.target.value;
                  setProjectId(next);
                  if (next !== REQUEST_PROJECT_OPTION_VALUE) {
                    setCustomProjectLabel("");
                  }
                }}
                className="field-control min-h-11"
              >
                <option value={REQUEST_PROJECT_OPTION_VALUE}>
                  Request (di luar proyek)
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {isRequestSelection && (
              <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                <label
                  htmlFor={formCustomProjectId}
                  className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Asal request / keterangan proyek (opsional)
                </label>
                <input
                  id={formCustomProjectId}
                  name="custom_project_label"
                  type="text"
                  maxLength={150}
                  aria-describedby={formCustomProjectHelpId}
                  placeholder="Contoh: Divisi HRD, Pak Budi, atau Event Dadakan"
                  value={customProjectLabel}
                  onChange={(e) => setCustomProjectLabel(e.target.value)}
                  className="field-control min-h-11"
                />
                <p
                  id={formCustomProjectHelpId}
                  className="mt-1.5 text-xs text-[var(--text-muted)]"
                >
                  Tugas Request tidak membuat entri baru di halaman Proyek &amp; campaign. Biarkan kosong jika cukup diberi label Request.
                </p>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor={titleId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Judul output / kebutuhan
            </label>
            <input
              id={titleId}
              name="title"
              type="text"
              required
              minLength={3}
              maxLength={200}
              placeholder="Contoh: Reels Instagram Pengenalan Program"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={formDescId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Brief &amp; catatan produksi
            </label>
            <textarea
              id={formDescId}
              name="description"
              rows={3}
              placeholder="Pesan utama, format rasio, durasi, dan poin wajib..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={formPriorityId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Prioritas
              </label>
              <select
                id={formPriorityId}
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="field-control min-h-11"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor={formStartId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Tanggal mulai
              </label>
              <input
                id={formStartId}
                name="start_date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="field-control min-h-11"
              />
            </div>
            <div>
              <label
                htmlFor={formDueId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Deadline produksi
              </label>
              <input
                id={formDueId}
                name="due_date"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="field-control min-h-11"
              />
            </div>
            <div>
              <label
                htmlFor={formPublishId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Target tayang
              </label>
              <input
                id={formPublishId}
                name="publish_at"
                type="datetime-local"
                value={publishAt}
                onChange={(e) => setPublishAt(e.target.value)}
                className="field-control min-h-11"
              />
            </div>
          </div>

          {isHeadOfMedia ? (
            creatives.length > 0 && (
              <fieldset className="space-y-2 rounded-[6px] border border-[var(--border-default)] p-3">
                <legend className="px-1 text-xs font-bold text-[var(--text-muted)] uppercase">
                  Tugaskan PIC (multi-PIC + 1 PIC utama)
                </legend>
                <div className="space-y-2">
                  {creatives.map((member) => {
                    const checked = selectedAssignees.includes(member.id);
                    return (
                      <div
                        key={member.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAssignee(member.id)}
                            className="h-4 w-4 cursor-pointer"
                          />
                          <span className="font-medium text-[var(--text-primary)]">
                            {member.full_name}
                            {member.role === "head_of_media" ? (
                              <span className="ml-1.5 text-xs font-semibold text-[var(--brand-khaki)]">
                                (Head of Media)
                              </span>
                            ) : null}
                          </span>
                        </label>
                        {checked && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--brand-khaki)]">
                            <input
                              type="radio"
                              name="primary-assignee"
                              checked={primaryAssigneeId === member.id}
                              onChange={() => setPrimaryAssigneeId(member.id)}
                              className="cursor-pointer"
                            />
                            <span>PIC Utama</span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )
          ) : (
            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">
                PIC Utama otomatis:
              </span>{" "}
              {currentUserName ?? "Akun Anda"}. Head of Media akan menerima notifikasi saat tugas disimpan.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan tugas"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Quick View Modal (2-layer workflow: Brief + Quick Actions -> optional full detail) */}
      <ModalDialog
        open={quickViewTask !== null}
        onClose={() => {
          setQuickViewTask(null);
          setQuickSubmitMode(null);
        }}
        title={quickViewTask?.title ?? "Ringkasan Tugas"}
        description={
          quickViewTask
            ? formatTaskProjectLabel(
                quickViewTask.project?.name,
                quickViewTask.custom_project_label
              )
            : undefined
        }
      >
        {quickViewTask && (() => {
          const canQuickOperate =
            canCreateTask &&
            (isHeadOfMedia || isTaskAssignedToUser(quickViewTask, currentUserId));
          const quickDeadline = getDeadlineIndicator(
            quickViewTask.due_date,
            quickViewTask.status,
            new Date(),
            quickViewTask.completed_at,
            quickViewTask.submitted_for_review_at
          );
          const primaryPic =
            quickViewTask.task_assignments.find((a) => a.is_primary) ??
            quickViewTask.task_assignments[0];

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStatusBadge status={quickViewTask.status} />
                <TaskPriorityBadge priority={quickViewTask.priority} />
                {quickViewTask.due_date && (
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Deadline: {formatDate(quickViewTask.due_date)} ({quickDeadline.label})
                  </span>
                )}
              </div>

              {primaryPic?.profile && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <AvatarChip
                    name={primaryPic.profile.full_name}
                    avatarUrl={primaryPic.profile.avatar_url}
                    isPrimary={primaryPic.is_primary}
                    size="sm"
                  />
                  <span>
                    PIC:{" "}
                    <strong className="text-[var(--text-primary)]">
                      {primaryPic.profile.full_name}
                    </strong>
                    {quickViewTask.task_assignments.length > 1
                      ? ` (+${quickViewTask.task_assignments.length - 1} lainnya)`
                      : ""}
                  </span>
                </div>
              )}

              <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5">
                <p className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Brief &amp; Kebutuhan Output
                </p>
                <p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                  {quickViewTask.description ||
                    "Belum ada deskripsi brief tambahan pada tugas ini."}
                </p>
              </div>

              {quickActionError && <ErrorBanner message={quickActionError} />}

              {quickActionSuccess && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3 text-xs font-semibold text-[var(--status-ok-ink)]"
                >
                  {quickActionSuccess}
                </div>
              )}

              {canQuickOperate && quickSubmitMode && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanedItems = quickLinks
                      .map((row) => ({
                        name: row.name.trim() || undefined,
                        url: row.url.trim(),
                      }))
                      .filter((row) => row.url.length > 0);

                    void runQuickWorkflow(
                      quickViewTask,
                      quickSubmitMode === "submit_review"
                        ? "submit-review"
                        : "resubmit",
                      {
                        note: quickNote.trim() || undefined,
                        resource_items:
                          cleanedItems.length > 0 ? cleanedItems : undefined,
                      }
                    );
                  }}
                  className="space-y-3 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] uppercase">
                      {quickSubmitMode === "submit_review"
                        ? "Kirim Draft untuk QC"
                        : "Kirim Ulang Hasil Revisi"}
                    </span>
                    {quickLinks.length < 10 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuickLinks((prev) => [...prev, { name: "", url: "" }])
                        }
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                      >
                        <WorkspaceIcon name="plus" size={12} />
                        <span>Tambah link</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {quickLinks.map((row, idx) => (
                      <div
                        key={`quick-link-${idx}`}
                        className="grid gap-2 sm:grid-cols-12"
                      >
                        <input
                          type="text"
                          maxLength={200}
                          placeholder="Label (opsional)"
                          value={row.name}
                          onChange={(e) =>
                            setQuickLinks((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              )
                            )
                          }
                          className="field-control min-h-10 bg-[var(--bg-surface)] sm:col-span-4"
                        />
                        <input
                          type="url"
                          placeholder="https://drive.google.com/..."
                          value={row.url}
                          onChange={(e) =>
                            setQuickLinks((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, url: e.target.value } : item
                              )
                            )
                          }
                          className={`field-control min-h-10 bg-[var(--bg-surface)] ${
                            quickLinks.length > 1 ? "sm:col-span-6" : "sm:col-span-8"
                          }`}
                        />
                        {quickLinks.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuickLinks((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-[var(--status-danger-ink)] sm:col-span-2"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Catatan singkat (opsional)..."
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    className="field-control bg-[var(--bg-surface)]"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickSubmitMode(null)}
                      className="inline-flex h-10 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={quickActionBusy}
                      className="inline-flex h-10 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-3.5 text-xs font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
                    >
                      {quickActionBusy ? "Mengirim..." : "Konfirmasi kirim"}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {canQuickOperate && quickViewTask.status === "brief" && (
                    <button
                      type="button"
                      disabled={quickActionBusy}
                      onClick={() => runQuickWorkflow(quickViewTask, "start")}
                      className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {quickActionBusy ? "Memproses..." : "Mulai produksi"}
                    </button>
                  )}

                  {canQuickOperate &&
                    quickViewTask.status === "in_production" &&
                    !quickSubmitMode && (
                      <button
                        type="button"
                        disabled={quickActionBusy}
                        onClick={() => setQuickSubmitMode("submit_review")}
                        className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Kirim untuk QC
                      </button>
                    )}

                  {canQuickOperate &&
                    quickViewTask.status === "revision" &&
                    !quickSubmitMode && (
                      <button
                        type="button"
                        disabled={quickActionBusy}
                        onClick={() => setQuickSubmitMode("resubmit")}
                        className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Kirim ulang revisi
                      </button>
                    )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickViewTask(null)}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Tutup
                  </button>
                  <Link
                    href={`/tasks/${quickViewTask.id}`}
                    className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                  >
                    Lihat detail lengkap
                  </Link>
                </div>
              </div>
            </div>
          );
        })()}
      </ModalDialog>
    </div>
  );
}
