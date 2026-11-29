"use client";

import Link from "next/link";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { groupTasksByTimelinePhase } from "@/features/timeline/utils/phases";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import type { TaskListItem } from "@/features/tasks";

interface TimelinePhaseBoardProps {
  tasks: TaskListItem[];
  totalCount: number;
  blockersByTask: Map<string, TaskListItem[]>;
  isHeadOfMedia: boolean;
  onReschedule: (task: TaskListItem) => void;
}

export function TimelinePhaseBoard({
  tasks,
  totalCount,
  blockersByTask,
  isHeadOfMedia,
  onReschedule,
}: TimelinePhaseBoardProps) {
  const columns = groupTasksByTimelinePhase(tasks);

  return (
    <div className="space-y-4">
      <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
        Tahapan umum untuk seluruh proyek: <strong>Persiapan</strong> (Brief),{" "}
        <strong>Produksi</strong> (Dalam Produksi &amp; Revisi),{" "}
        <strong>Pascaproduksi</strong> (Menunggu QC &amp; Disetujui),{" "}
        <strong>Publikasi</strong> (Siap Tayang), dan <strong>Selesai</strong>.
      </div>

      {/* 5-stage grid: 3 columns on row 1, 2 columns on row 2 at desktop (matches reference) */}
      <div
        aria-label="Papan tahapan timeline produksi"
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        {columns.map((column) => (
          <section
            key={column.id}
            aria-labelledby={`phase-heading-${column.id}`}
            className="flex flex-col rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/75 p-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <h2
                  id={`phase-heading-${column.id}`}
                  className="text-sm font-bold text-[var(--text-primary)]"
                >
                  {column.label}
                </h2>
              </div>
              <span className="shrink-0 rounded-[4px] bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                {column.items.length} tugas
              </span>
            </div>

            {column.items.length === 0 ? (
              <div className="flex min-h-24 flex-1 items-center justify-center rounded-[6px] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)]/50 px-3 py-5 text-center text-xs text-[var(--text-muted)]">
                Belum ada tugas pada tahap {column.label.toLowerCase()}.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {column.items.map((task) => {
                  const overdue = isTaskOverdue(task.due_date, task.status);
                  const blockers = blockersByTask.get(task.id) ?? [];
                  const primary =
                    task.task_assignments.find((a) => a.is_primary) ??
                    task.task_assignments[0];
                  const picLabel =
                    primary?.profile?.full_name ?? "Belum ditentukan";

                  return (
                    <li
                      key={task.id}
                      className="rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 transition-colors hover:border-[var(--brand-primary)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex max-w-full truncate rounded-[4px] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          {formatTaskProjectLabel(
                            task.project?.name,
                            task.custom_project_label
                          )}
                        </span>
                        {(task.priority === "high" ||
                          task.priority === "urgent") && (
                          <TaskPriorityBadge priority={task.priority} />
                        )}
                      </div>

                      <Link
                        href={`/tasks/${task.id}`}
                        className="mt-2 block text-sm font-bold leading-snug text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                      >
                        {task.title}
                      </Link>

                      <p
                        className={`mt-1.5 text-xs ${
                          overdue
                            ? "font-semibold text-[var(--status-danger-ink)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {task.due_date
                          ? formatDate(task.due_date)
                          : "Tanpa deadline"}{" "}
                        · {picLabel}
                        {overdue ? " (Terlambat)" : ""}
                      </p>

                      {blockers.length > 0 && (
                        <p className="mt-2 rounded-[4px] bg-[var(--status-warn-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--status-warn-ink)]">
                          Menunggu: {blockers.map((b) => b.title).join(", ")}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-1">
                        <TaskStatusBadge status={task.status} />
                        {isHeadOfMedia && (
                          <button
                            type="button"
                            onClick={() => onReschedule(task)}
                            className="inline-flex min-h-11 cursor-pointer items-center rounded-[5px] border border-[var(--border-default)] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand-primary)] hover:text-[var(--text-primary)]"
                          >
                            Jadwal
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
        <span>
          <strong className="text-[var(--text-primary)]">{tasks.length}</strong>{" "}
          tugas sesuai filter · {totalCount} total
        </span>
        <span>Satu sumber data · sinkron Realtime &amp; fallback 30 detik</span>
      </div>
    </div>
  );
}
