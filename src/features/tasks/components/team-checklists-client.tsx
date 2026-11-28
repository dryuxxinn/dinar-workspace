"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { TaskStatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import type { WorkspaceChecklistItem } from "@/features/tasks";

interface TeamChecklistsClientProps {
  initialItems: WorkspaceChecklistItem[];
}

type ChecklistFilter = "pending" | "completed" | "all";

export function TeamChecklistsClient({
  initialItems,
}: TeamChecklistsClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<WorkspaceChecklistItem[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<ChecklistFilter>("pending");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const projects = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (item.task.project) {
        map.set(item.task.project.id, item.task.project.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [items]);

  const totalCount = items.length;
  const completedCount = items.filter((item) => item.is_completed).length;
  const pendingCount = totalCount - completedCount;
  const completionPct =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === "pending" && item.is_completed) return false;
      if (statusFilter === "completed" && !item.is_completed) return false;
      if (
        projectFilter !== "all" &&
        item.task.project?.id !== projectFilter
      ) {
        return false;
      }
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchTask = item.task.title.toLowerCase().includes(q);
        const matchProject =
          item.task.project?.name.toLowerCase().includes(q) ?? false;
        if (!matchTitle && !matchTask && !matchProject) return false;
      }
      return true;
    });
  }, [items, statusFilter, projectFilter, searchQuery]);

  const groupedByTask = useMemo(() => {
    const groups = new Map<
      string,
      {
        task: WorkspaceChecklistItem["task"];
        items: WorkspaceChecklistItem[];
      }
    >();

    for (const item of filtered) {
      const existing = groups.get(item.task.id);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.task.id, { task: item.task, items: [item] });
      }
    }

    return Array.from(groups.values());
  }, [filtered]);

  async function handleToggle(item: WorkspaceChecklistItem) {
    setErrorMsg(null);
    setBusyId(item.id);
    const nextCompleted = !item.is_completed;

    try {
      const res = await fetch(`/api/checklists/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_completed: nextCompleted }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memperbarui status checklist.");
        return;
      }

      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                is_completed: nextCompleted,
                completed_at: nextCompleted ? new Date().toISOString() : null,
              }
            : entry
        )
      );
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat memperbarui checklist.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Checklist Tim
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Daftar Pemeriksaan Produksi ({pendingCount} Tersisa)
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Pantau dan centang langkah teknis lintas tugas produksi dari satu halaman terpusat.
        </p>
      </div>

      {/* Summary metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Total Item</p>
          <p className="font-display mt-1 text-2xl font-semibold text-[var(--text-primary)]">
            {totalCount}
          </p>
        </div>
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Belum Selesai</p>
          <p className="font-display mt-1 text-2xl font-semibold text-[var(--status-warn-ink)]">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Sudah Selesai</p>
          <p className="font-display mt-1 text-2xl font-semibold text-[var(--status-ok-ink)]">
            {completedCount}
          </p>
        </div>
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Penyelesaian</p>
          <p className="font-display mt-1 text-2xl font-semibold text-[var(--brand-primary)]">
            {completionPct}%
          </p>
        </div>
      </div>

      {errorMsg && <ErrorBanner title="Aksi checklist gagal" message={errorMsg} />}

      {/* Filter toolbar */}
      <div className="grid gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label
            htmlFor="checklist-search"
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Cari checklist atau tugas
          </label>
          <input
            id="checklist-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari langkah checklist, judul tugas, atau proyek..."
            className="field-control min-h-11"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="checklist-project"
            className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
          >
            Proyek
          </label>
          <select
            id="checklist-project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="field-control min-h-11"
          >
            <option value="all">Semua proyek</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-end gap-2 sm:col-span-4 sm:justify-end">
          {(
            [
              { key: "pending", label: `Belum (${pendingCount})` },
              { key: "completed", label: `Selesai (${completedCount})` },
              { key: "all", label: `Semua (${totalCount})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex min-h-11 cursor-pointer items-center rounded-[6px] border px-3 text-xs font-semibold ${
                  active
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {groupedByTask.length === 0 ? (
        <EmptyState
          title="Tidak ada item checklist pada tampilan ini"
          description={
            totalCount === 0
              ? "Checklist dapat ditambahkan dari halaman detail tugas atau otomatis saat memakai Template Brief."
              : "Ubah filter status, proyek, atau kata kunci pencarian untuk melihat item lain."
          }
        />
      ) : (
        <div className="space-y-4">
          {groupedByTask.map((group) => {
            const overdue = isTaskOverdue(group.task.due_date, group.task.status);
            return (
              <section
                key={group.task.id}
                className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-3">
                  <div>
                    {group.task.project && (
                      <p className="text-xs font-bold tracking-wider text-[var(--brand-khaki)] uppercase">
                        {group.task.project.name}
                      </p>
                    )}
                    <h2 className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                      <Link
                        href={`/tasks/${group.task.id}`}
                        className="hover:text-[var(--brand-primary)] hover:underline"
                      >
                        {group.task.title}
                      </Link>
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <TaskStatusBadge status={group.task.status} />
                    {group.task.due_date && (
                      <span
                        className={`text-xs font-semibold ${
                          overdue
                            ? "text-[var(--status-danger-ink)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        Deadline {formatDate(group.task.due_date)}
                      </span>
                    )}
                  </div>
                </div>

                <ul className="mt-2 divide-y divide-[var(--border-default)]">
                  {group.items.map((item) => (
                    <li key={item.id} className="py-2">
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={item.is_completed}
                          disabled={busyId === item.id}
                          onChange={() => handleToggle(item)}
                          className="h-4 w-4 shrink-0 cursor-pointer"
                        />
                        <span
                          className={
                            item.is_completed
                              ? "text-[var(--text-muted)] line-through"
                              : "font-medium text-[var(--text-primary)]"
                          }
                        >
                          {item.title}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
