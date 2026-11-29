"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from "@/lib/constants/workspace";
import {
  DEPENDENCY_TYPES,
  DEPENDENCY_TYPE_LABELS,
  wouldCreateDependencyCycle,
} from "@/features/timeline/schemas/timeline.schema";
import { TimelinePhaseBoard } from "@/features/timeline/components/timeline-phase-board";
import { CalendarView } from "@/features/calendar/components/calendar-view";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import {
  formatTaskProjectLabel,
  isRequestTask,
  REQUEST_PROJECT_OPTION_VALUE,
} from "@/features/tasks/utils/project-label";
import { sortTasksForUser } from "@/features/tasks/utils/task-sort";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { TaskListItem } from "@/features/tasks";
import type {
  DependencyType,
  ProjectRow,
  TaskDependencyRow,
} from "@/types/database.types";

interface TimelineClientProps {
  initialTasks: TaskListItem[];
  projects: Pick<ProjectRow, "id" | "name" | "status">[];
  initialDependencies: TaskDependencyRow[];
  isHeadOfMedia: boolean;
  currentUserId?: string;
  migrationPending: boolean;
  initialView?: ViewMode;
}

type ViewMode = "phases" | "gantt" | "calendar";
type RangeDays = 14 | 30 | 60;
type GroupMode = "project" | "pic";

const MS_PER_DAY = 86_400_000;

function startOfDayUtc(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseDayTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const datePart = value.slice(0, 10);
  const [y, m, d] = datePart.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

function formatShortTick(timestamp: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(timestamp));
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TimelineClient({
  initialTasks,
  projects,
  initialDependencies,
  isHeadOfMedia,
  currentUserId,
  migrationPending,
  initialView = "phases",
}: TimelineClientProps) {
  const router = useRouter();
  const searchInputId = useId();
  const projectFilterId = useId();
  const picFilterId = useId();
  const statusFilterId = useId();
  const priorityFilterId = useId();
  const depPredId = useId();
  const depSuccId = useId();
  const depTypeId = useId();
  const schedStartId = useId();
  const schedDueId = useId();
  const schedPubId = useId();

  const [tasks, setTasks] = useState<TaskListItem[]>(initialTasks);
  const [dependencies, setDependencies] =
    useState<TaskDependencyRow[]>(initialDependencies);
  const [viewMode, setViewMode] = useState<ViewMode>(initialView);
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [groupMode, setGroupMode] = useState<GroupMode>("project");
  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [picFilter, setPicFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const todayMs = useMemo(() => startOfDayUtc(new Date()), []);
  const [windowStartMs, setWindowStartMs] = useState<number>(
    () => startOfDayUtc(new Date()) - 3 * MS_PER_DAY
  );

  // Modals & action feedback
  const [depModalOpen, setDepModalOpen] = useState(false);
  const [predecessorId, setPredecessorId] = useState("");
  const [successorId, setSuccessorId] = useState("");
  const [dependencyType, setDependencyType] =
    useState<DependencyType>("finish_to_start");

  const [rescheduleTask, setRescheduleTask] = useState<TaskListItem | null>(null);
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPublishAt, setEditPublishAt] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const taskById = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks]
  );

  // Map each task to its unfinished blocking predecessors
  const blockersByTask = useMemo(() => {
    const map = new Map<string, TaskListItem[]>();
    for (const dep of dependencies) {
      const pred = taskById.get(dep.depends_on_task_id);
      if (!pred) continue;
      const isBlocking =
        dep.dependency_type === "finish_to_start"
          ? pred.status !== "completed"
          : pred.status === "brief";
      if (!isBlocking) continue;

      const list = map.get(dep.task_id) ?? [];
      list.push(pred);
      map.set(dep.task_id, list);
    }
    return map;
  }, [dependencies, taskById]);

  const picOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of tasks) {
      for (const assignment of task.task_assignments) {
        if (assignment.profile) {
          map.set(assignment.user_id, assignment.profile.full_name);
        }
      }
    }
    return Array.from(map.entries())
      .map(([id, full_name]) => ({ id, full_name }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = tasks.filter((task) => {
      if (q) {
        const matchTitle = task.title.toLowerCase().includes(q);
        const matchProject = formatTaskProjectLabel(
          task.project?.name,
          task.custom_project_label
        )
          .toLowerCase()
          .includes(q);
        const matchPic = task.task_assignments.some((a) =>
          a.profile?.full_name.toLowerCase().includes(q)
        );
        if (!matchTitle && !matchProject && !matchPic) return false;
      }
      if (projectFilter !== "all") {
        if (projectFilter === REQUEST_PROJECT_OPTION_VALUE) {
          if (!isRequestTask(task)) return false;
        } else if (task.project_id !== projectFilter) {
          return false;
        }
      }
      if (picFilter === "unassigned") {
        if (task.task_assignments.length > 0) return false;
      } else if (picFilter !== "all") {
        if (!task.task_assignments.some((a) => a.user_id === picFilter)) {
          return false;
        }
      }
      if (statusFilter !== "all" && task.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }
      if (onlyAtRisk) {
        const overdue = isTaskOverdue(task.due_date, task.status);
        const blocked = (blockersByTask.get(task.id)?.length ?? 0) > 0;
        if (!overdue && !blocked) return false;
      }
      return true;
    });
    return sortTasksForUser(matched, currentUserId);
  }, [
    tasks,
    searchQuery,
    projectFilter,
    picFilter,
    statusFilter,
    priorityFilter,
    onlyAtRisk,
    blockersByTask,
    currentUserId,
  ]);

  const activeFilterCount =
    (projectFilter !== "all" ? 1 : 0) +
    (picFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (onlyAtRisk ? 1 : 0);

  function resetFilters() {
    setSearchQuery("");
    setProjectFilter("all");
    setPicFilter("all");
    setStatusFilter("all");
    setPriorityFilter("all");
    setOnlyAtRisk(false);
  }

  const scheduledTasks = useMemo(
    () =>
      filteredTasks.filter(
        (t) => Boolean(t.start_date || t.due_date || t.publish_at)
      ),
    [filteredTasks]
  );

  const unscheduledTasks = useMemo(
    () =>
      filteredTasks.filter(
        (t) => !t.start_date && !t.due_date && !t.publish_at
      ),
    [filteredTasks]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, { label: string; items: TaskListItem[] }>();

    for (const task of scheduledTasks) {
      if (groupMode === "project") {
        const key = task.project?.id ?? REQUEST_PROJECT_OPTION_VALUE;
        const label = task.project?.name ?? "Request (di luar proyek)";
        const group = map.get(key) ?? { label, items: [] };
        group.items.push(task);
        map.set(key, group);
      } else {
        const primary =
          task.task_assignments.find((a) => a.is_primary) ??
          task.task_assignments[0];
        const key = primary?.user_id ?? "unassigned";
        const label = primary?.profile?.full_name ?? "Belum ditentukan PIC";
        const group = map.get(key) ?? { label, items: [] };
        group.items.push(task);
        map.set(key, group);
      }
    }

    return Array.from(map.entries()).map(([id, value]) => ({ id, ...value }));
  }, [scheduledTasks, groupMode]);

  const windowEndMs = windowStartMs + rangeDays * MS_PER_DAY;
  const totalWindowMs = rangeDays * MS_PER_DAY;
  const todayPercent =
    todayMs >= windowStartMs && todayMs <= windowEndMs
      ? ((todayMs - windowStartMs) / totalWindowMs) * 100
      : null;

  const ticks = useMemo(() => {
    const stepDays = rangeDays === 14 ? 2 : rangeDays === 30 ? 5 : 10;
    const list: Array<{ ms: number; leftPercent: number; label: string }> = [];
    for (let day = 0; day < rangeDays; day += stepDays) {
      const ms = windowStartMs + day * MS_PER_DAY;
      list.push({
        ms,
        leftPercent: (day / rangeDays) * 100,
        label: formatShortTick(ms),
      });
    }
    return list;
  }, [windowStartMs, rangeDays]);

  function openReschedule(task: TaskListItem) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRescheduleTask(task);
    setEditStartDate(task.start_date ?? "");
    setEditDueDate(toDatetimeLocalValue(task.due_date));
    setEditPublishAt(toDatetimeLocalValue(task.publish_at));
  }

  async function handleAddDependency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!predecessorId || !successorId) {
      setErrorMsg("Pilih kedua tugas terlebih dahulu.");
      return;
    }

    if (wouldCreateDependencyCycle(dependencies, successorId, predecessorId)) {
      setErrorMsg(
        "Dependensi melingkar terdeteksi. Pilih urutan tugas yang tidak membentuk siklus."
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/timeline/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_id: successorId,
          depends_on_task_id: predecessorId,
          dependency_type: dependencyType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menambahkan dependensi.");
        return;
      }

      setDependencies((prev) => [...prev, json.data]);
      setPredecessorId("");
      setSuccessorId("");
      setSuccessMsg("Relasi dependensi tugas berhasil ditambahkan.");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menyimpan dependensi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDependency(depId: string) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/timeline/dependencies/${depId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.error?.message ?? "Gagal menghapus dependensi.");
        return;
      }
      setDependencies((prev) => prev.filter((d) => d.id !== depId));
      setSuccessMsg("Relasi dependensi telah dihapus.");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menghapus dependensi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduleTask) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${rescheduleTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          start_date: editStartDate || null,
          due_date: editDueDate ? new Date(editDueDate).toISOString() : null,
          publish_at: editPublishAt
            ? new Date(editPublishAt).toISOString()
            : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal memperbarui jadwal tugas.");
        return;
      }

      setTasks((prev) =>
        prev.map((item) =>
          item.id === rescheduleTask.id
            ? {
                ...item,
                start_date: json.data.start_date,
                due_date: json.data.due_date,
                publish_at: json.data.publish_at,
              }
            : item
        )
      );
      setRescheduleTask(null);
      setSuccessMsg("Jadwal tugas berhasil diperbarui.");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat memperbarui jadwal.");
    } finally {
      setBusy(false);
    }
  }

  const totalBlocked = Array.from(blockersByTask.values()).filter(
    (list) => list.length > 0
  ).length;
  const totalOverdue = tasks.filter((t) =>
    isTaskOverdue(t.due_date, t.status)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Timeline &amp; Kalender
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Linimasa &amp; Jadwal Produksi Tim
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Pantau fase produksi, diagram Gantt, kalender tayang, tugas terlambat ({totalOverdue}), dan tugas terhambat prasyarat ({totalBlocked}).
          </p>
        </div>

        {isHeadOfMedia && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={migrationPending}
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setDepModalOpen(true);
              }}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Dependensi ({dependencies.length})</span>
            </button>
            <Link
              href="/tasks?new=1"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
            >
              <WorkspaceIcon name="plus" size={16} />
              <span>Tambah tugas</span>
            </Link>
          </div>
        )}
      </div>

      {migrationPending && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-xs text-[var(--status-warn-ink)]"
        >
          <p className="font-bold uppercase">Migrasi SQL 0014 Belum Dijalankan</p>
          <p className="mt-1">
            Tampilan 5 fase dan Gantt timeline tetap dapat digunakan. Untuk mengaktifkan penyimpanan relasi dependensi antar-tugas, jalankan file{" "}
            <code>supabase/migrations/20261128001400_create_timeline_dependencies_and_brief_templates.sql</code>{" "}
            di Supabase SQL Editor.
          </p>
        </div>
      )}

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      {/* Controls & Filters */}
      <div className="space-y-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Hybrid View Switcher */}
          <div
            role="tablist"
            aria-label="Mode tampilan timeline"
            className="flex flex-wrap gap-1.5"
          >
            {(
              [
                { value: "phases", label: "Fase Produksi (5 Kolom)" },
                { value: "gantt", label: "Gantt & Dependensi" },
                { value: "calendar", label: "Kalender" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={viewMode === opt.value}
                onClick={() => setViewMode(opt.value)}
                className={`inline-flex h-11 cursor-pointer items-center rounded-[6px] px-3.5 text-xs font-bold ${
                  viewMode === opt.value
                    ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                    : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Gantt-specific controls (group mode, zoom, pan) */}
          {viewMode === "gantt" && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Kelompokkan Gantt"
                className="flex items-center gap-1 rounded-[6px] border border-[var(--border-default)] p-1"
              >
                {(
                  [
                    { value: "project", label: "Per Proyek" },
                    { value: "pic", label: "Per PIC" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={groupMode === opt.value}
                    onClick={() => setGroupMode(opt.value)}
                    className={`inline-flex h-9 cursor-pointer items-center rounded-[4px] px-2.5 text-xs font-bold ${
                      groupMode === opt.value
                        ? "bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-[6px] border border-[var(--border-default)] p-1">
                {([14, 30, 60] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRangeDays(days)}
                    className={`inline-flex h-9 cursor-pointer items-center rounded-[4px] px-2.5 text-xs font-bold ${
                      rangeDays === days
                        ? "bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {days} Hari
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setWindowStartMs(
                      (prev) => prev - Math.floor(rangeDays / 2) * MS_PER_DAY
                    )
                  }
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Mundur
                </button>
                <button
                  type="button"
                  onClick={() => setWindowStartMs(todayMs - 3 * MS_PER_DAY)}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Hari ini
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWindowStartMs(
                      (prev) => prev + Math.floor(rangeDays / 2) * MS_PER_DAY
                    )
                  }
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Maju
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact 1-bar search + collapsible Filter options (unified with Tasks Board) */}
        <div className="space-y-3 border-t border-[var(--border-default)] pt-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <label htmlFor={searchInputId} className="visually-hidden">
                Cari tugas
              </label>
              <input
                id={searchInputId}
                type="search"
                enterKeyHint="search"
                placeholder="Cari tugas, proyek, asal request, atau PIC..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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

              {(activeFilterCount > 0 || searchQuery.trim().length > 0) && (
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
            <div className="space-y-3 border-t border-[var(--border-default)] pt-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={picFilterId}
                    className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
                  >
                    PIC
                  </label>
                  <select
                    id={picFilterId}
                    value={picFilter}
                    onChange={(e) => setPicFilter(e.target.value)}
                    className="field-control min-h-11"
                  >
                    <option value="all">Semua PIC</option>
                    <option value="unassigned">Belum ditentukan</option>
                    {picOptions.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.full_name}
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
                    {TASK_STATUSES.filter((s) => s !== "cancelled").map((s) => (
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={onlyAtRisk}
                    onChange={(e) => setOnlyAtRisk(e.target.checked)}
                    className="h-4 w-4 cursor-pointer"
                  />
                  <span>Hanya tampilkan tugas terhambat / terlambat</span>
                </label>
                <span className="text-xs text-[var(--text-muted)]">
                  Menampilkan{" "}
                  <strong className="text-[var(--text-primary)]">
                    {filteredTasks.length}
                  </strong>{" "}
                  dari {tasks.length} tugas aktif
                </span>
              </div>
            </div>
          )}

          {!filterOpen &&
            (activeFilterCount > 0 || searchQuery.trim().length > 0) && (
              <p className="text-xs text-[var(--text-muted)]">
                Menampilkan{" "}
                <strong className="text-[var(--text-primary)]">
                  {filteredTasks.length}
                </strong>{" "}
                dari {tasks.length} tugas aktif
              </p>
            )}
        </div>
      </div>

      {/* Mode 1: 5-Stage Phase Board | Mode 2: Gantt Chart | Mode 3: Calendar */}
      {viewMode === "phases" ? (
        <TimelinePhaseBoard
          tasks={filteredTasks}
          totalCount={tasks.length}
          blockersByTask={blockersByTask}
          isHeadOfMedia={isHeadOfMedia}
          onReschedule={openReschedule}
        />
      ) : viewMode === "calendar" ? (
        <CalendarView tasks={filteredTasks} embedded />
      ) : scheduledTasks.length === 0 ? (
        <EmptyState
          title="Belum ada tugas terjadwal pada filter ini"
          description="Tambahkan tanggal mulai, deadline, atau target tayang pada tugas agar tampil sebagai batang jadwal di mode Gantt, atau lihat semua tugas pada mode Fase Produksi."
          action={
            <button
              type="button"
              onClick={() => setViewMode("phases")}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
            >
              Lihat Fase Produksi (5 Kolom)
            </button>
          }
        />
      ) : (
        <>
          <section
            aria-label="Diagram Gantt jadwal produksi"
            className="hidden overflow-hidden rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] md:block"
          >
            {/* Timeline scale header */}
            <div className="grid grid-cols-[290px_1fr] border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <div className="border-r border-[var(--border-default)] px-4 py-3 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Tugas &amp; Dependensi
              </div>
              <div className="relative h-10 px-2">
                {ticks.map((tick) => (
                  <span
                    key={tick.ms}
                    style={{ left: `${tick.leftPercent}%` }}
                    className="absolute top-1/2 -translate-y-1/2 text-[11px] font-bold text-[var(--text-muted)] whitespace-nowrap"
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>

            {grouped.map((group) => (
              <div
                key={group.id}
                className="border-b border-[var(--border-default)] last:border-b-0"
              >
                <div className="bg-[var(--bg-subtle)]/60 px-4 py-2 text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase">
                  {group.label} ({group.items.length})
                </div>

                {group.items.map((task) => {
                  const startMs =
                    parseDayTimestamp(task.start_date) ??
                    parseDayTimestamp(task.due_date) ??
                    parseDayTimestamp(task.publish_at) ??
                    todayMs;
                  const endMs = Math.max(
                    startMs + MS_PER_DAY,
                    (parseDayTimestamp(task.due_date) ??
                      parseDayTimestamp(task.publish_at) ??
                      startMs) + MS_PER_DAY
                  );
                  const publishMs = parseDayTimestamp(task.publish_at);

                  const clampedStart = Math.max(startMs, windowStartMs);
                  const clampedEnd = Math.min(endMs, windowEndMs);
                  const visibleInWindow =
                    endMs >= windowStartMs && startMs <= windowEndMs;
                  const leftPct = Math.max(
                    0,
                    ((clampedStart - windowStartMs) / totalWindowMs) * 100
                  );
                  const widthPct = Math.max(
                    2.5,
                    ((clampedEnd - clampedStart) / totalWindowMs) * 100
                  );
                  const publishPct =
                    publishMs !== null &&
                    publishMs >= windowStartMs &&
                    publishMs <= windowEndMs
                      ? ((publishMs - windowStartMs) / totalWindowMs) * 100
                      : null;

                  const overdue = isTaskOverdue(task.due_date, task.status);
                  const blockers = blockersByTask.get(task.id) ?? [];
                  const primary =
                    task.task_assignments.find((a) => a.is_primary) ??
                    task.task_assignments[0];

                  const barColor =
                    task.status === "completed"
                      ? "bg-[var(--status-ok-ink)] text-white"
                      : overdue
                        ? "bg-[var(--status-danger-ink)] text-white"
                        : blockers.length > 0
                          ? "bg-[var(--status-warn-ink)] text-white"
                          : "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]";

                  return (
                    <div
                      key={task.id}
                      className="grid grid-cols-[290px_1fr] border-t border-[var(--border-default)] hover:bg-[var(--bg-subtle)]/40"
                    >
                      <div className="flex flex-col justify-center gap-1 border-r border-[var(--border-default)] px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/tasks/${task.id}`}
                            className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                          >
                            {task.title}
                          </Link>
                          {isHeadOfMedia && (
                            <button
                              type="button"
                              onClick={() => openReschedule(task)}
                              className="shrink-0 rounded-[4px] border border-[var(--border-default)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[var(--brand-primary)] hover:text-[var(--text-primary)]"
                            >
                              Jadwal
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <TaskStatusBadge status={task.status} />
                          {primary?.profile && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                              <AvatarChip
                                name={primary.profile.full_name}
                                avatarUrl={primary.profile.avatar_url}
                                isPrimary={primary.is_primary}
                              />
                              <span>{primary.profile.full_name}</span>
                            </span>
                          )}
                        </div>

                        {blockers.length > 0 && (
                          <p className="text-[11px] font-semibold text-[var(--status-warn-ink)]">
                            Menunggu: {blockers.map((b) => b.title).join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="relative flex items-center px-2 py-3">
                        {/* Vertical tick grid lines */}
                        {ticks.map((tick) => (
                          <span
                            key={tick.ms}
                            aria-hidden="true"
                            style={{ left: `${tick.leftPercent}%` }}
                            className="pointer-events-none absolute inset-y-0 w-px bg-[var(--border-default)]/60"
                          />
                        ))}

                        {/* Vertical Today marker */}
                        {todayPercent !== null && (
                          <span
                            aria-hidden="true"
                            title="Hari ini"
                            style={{ left: `${todayPercent}%` }}
                            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-[var(--brand-gold)]"
                          />
                        )}

                        {visibleInWindow ? (
                          <Link
                            href={`/tasks/${task.id}`}
                            title={`${task.title} (${formatDate(task.start_date)} sampai ${formatDate(task.due_date)})`}
                            style={{
                              left: `${leftPct}%`,
                              width: `${Math.min(100 - leftPct, widthPct)}%`,
                            }}
                            className={`absolute z-10 flex h-8 items-center overflow-hidden rounded-[5px] px-2 text-xs font-semibold whitespace-nowrap ${barColor}`}
                          >
                            <span className="truncate">{task.title}</span>
                          </Link>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Di luar rentang tanggal tampilan ({formatDate(task.due_date)})
                          </span>
                        )}

                        {publishPct !== null && (
                          <span
                            title={`Target tayang: ${formatDate(task.publish_at)}`}
                            style={{ left: `${publishPct}%` }}
                            className="pointer-events-none absolute z-20 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-2 border-[var(--bg-surface)] bg-[var(--brand-gold)]"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </section>

          {/* Mobile Stacked Chronological Cards */}
          <div className="space-y-4 md:hidden">
            {grouped.map((group) => (
              <section key={group.id} className="space-y-2.5">
                <h2 className="text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase">
                  {group.label} ({group.items.length})
                </h2>
                {group.items.map((task) => {
                  const overdue = isTaskOverdue(task.due_date, task.status);
                  const blockers = blockersByTask.get(task.id) ?? [];

                  return (
                    <article
                      key={task.id}
                      className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <TaskStatusBadge status={task.status} />
                        <TaskPriorityBadge priority={task.priority} />
                      </div>
                      <Link
                        href={`/tasks/${task.id}`}
                        className="mt-2 block text-sm font-bold text-[var(--text-primary)] hover:underline"
                      >
                        {task.title}
                      </Link>
                      <dl className="mt-2.5 space-y-1 text-xs text-[var(--text-muted)]">
                        <div>Mulai: {formatDate(task.start_date)}</div>
                        <div
                          className={
                            overdue ? "font-bold text-[var(--status-danger-ink)]" : ""
                          }
                        >
                          Deadline: {formatDate(task.due_date)}
                          {overdue ? " (Terlambat)" : ""}
                        </div>
                        <div>Target tayang: {formatDate(task.publish_at)}</div>
                      </dl>
                      {blockers.length > 0 && (
                        <p className="mt-2 rounded-[4px] bg-[var(--status-warn-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--status-warn-ink)]">
                          Menunggu prasyarat: {blockers.map((b) => b.title).join(", ")}
                        </p>
                      )}
                      {isHeadOfMedia && (
                        <button
                          type="button"
                          onClick={() => openReschedule(task)}
                          className="mt-3 inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Ubah jadwal
                        </button>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </>
      )}

      {/* Legend + Active Dependencies List */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Relasi Dependensi Aktif ({dependencies.length})
          </h2>
          {dependencies.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Belum ada ketergantungan antar-tugas yang diatur.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border-default)]">
              {dependencies.map((dep) => {
                const pred = taskById.get(dep.depends_on_task_id);
                const succ = taskById.get(dep.task_id);
                if (!pred || !succ) return null;

                return (
                  <li
                    key={dep.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-[var(--text-primary)]">
                        <Link href={`/tasks/${pred.id}`} className="underline">
                          {pred.title}
                        </Link>{" "}
                        →{" "}
                        <Link href={`/tasks/${succ.id}`} className="underline">
                          {succ.title}
                        </Link>
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {DEPENDENCY_TYPE_LABELS[dep.dependency_type]}
                      </p>
                    </div>
                    {isHeadOfMedia && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteDependency(dep.id)}
                        className="inline-flex min-h-11 items-center rounded-[4px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                      >
                        Hapus
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Belum Dijadwalkan ({unscheduledTasks.length})
          </h2>
          {unscheduledTasks.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Seluruh tugas aktif pada filter saat ini sudah memiliki jadwal.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border-default)]">
              {unscheduledTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <Link
                    href={`/tasks/${task.id}`}
                    className="truncate font-semibold text-[var(--text-primary)] hover:underline"
                  >
                    {task.title}
                  </Link>
                  {isHeadOfMedia && (
                    <button
                      type="button"
                      onClick={() => openReschedule(task)}
                      className="inline-flex min-h-11 shrink-0 items-center rounded-[6px] border border-[var(--border-default)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
                    >
                      Atur jadwal
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Add Dependency Modal */}
      <ModalDialog
        open={depModalOpen}
        onClose={() => setDepModalOpen(false)}
        title="Atur Dependensi Antar-Tugas"
        description="Tentukan urutan ketergantungan agar tim tahu tugas mana yang harus selesai lebih dulu."
      >
        <form onSubmit={handleAddDependency} className="space-y-4">
          <div>
            <label
              htmlFor={depPredId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Tugas prasyarat (dikerjakan lebih dulu)
            </label>
            <select
              id={depPredId}
              required
              value={predecessorId}
              onChange={(e) => setPredecessorId(e.target.value)}
              className="field-control"
            >
              <option value="">Pilih tugas prasyarat...</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({TASK_STATUS_LABELS[t.status]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={depSuccId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Tugas lanjutan (bergantung pada prasyarat)
            </label>
            <select
              id={depSuccId}
              required
              value={successorId}
              onChange={(e) => setSuccessorId(e.target.value)}
              className="field-control"
            >
              <option value="">Pilih tugas lanjutan...</option>
              {tasks
                .filter((t) => t.id !== predecessorId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({TASK_STATUS_LABELS[t.status]})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={depTypeId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Jenis ketergantungan
            </label>
            <select
              id={depTypeId}
              value={dependencyType}
              onChange={(e) =>
                setDependencyType(e.target.value as DependencyType)
              }
              className="field-control"
            >
              {DEPENDENCY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {DEPENDENCY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDepModalOpen(false)}
              className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)]"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan dependensi"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Reschedule Modal */}
      <ModalDialog
        open={rescheduleTask !== null}
        onClose={() => setRescheduleTask(null)}
        title="Atur Ulang Jadwal Tugas"
        description={rescheduleTask ? `Tugas: ${rescheduleTask.title}` : undefined}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div>
            <label
              htmlFor={schedStartId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Tanggal mulai
            </label>
            <input
              id={schedStartId}
              type="date"
              value={editStartDate}
              onChange={(e) => setEditStartDate(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={schedDueId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Deadline produksi
            </label>
            <input
              id={schedDueId}
              type="datetime-local"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={schedPubId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Target tayang
            </label>
            <input
              id={schedPubId}
              type="datetime-local"
              value={editPublishAt}
              onChange={(e) => setEditPublishAt(e.target.value)}
              className="field-control"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRescheduleTask(null)}
              className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan jadwal"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
