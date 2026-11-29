"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils/format";
import { TaskStatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/state-feedback";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import type { TaskListItem } from "@/features/tasks";

interface CalendarViewProps {
  tasks: TaskListItem[];
  embedded?: boolean;
}

interface CalendarEvent {
  id: string;
  taskId: string;
  title: string;
  projectName: string | null;
  status: TaskListItem["status"];
  dateKey: string;
  kind: "deadline" | "publish" | "start";
}

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

export function CalendarView({ tasks, embedded = false }: CalendarViewProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const events: CalendarEvent[] = [];
  for (const task of tasks) {
    const label = formatTaskProjectLabel(
      task.project?.name,
      task.custom_project_label
    );
    if (task.due_date) {
      events.push({
        id: `${task.id}-due`,
        taskId: task.id,
        title: task.title,
        projectName: label,
        status: task.status,
        dateKey: toDateKey(task.due_date),
        kind: "deadline",
      });
    }
    if (task.publish_at) {
      events.push({
        id: `${task.id}-pub`,
        taskId: task.id,
        title: task.title,
        projectName: label,
        status: task.status,
        dateKey: toDateKey(task.publish_at),
        kind: "publish",
      });
    }
  }

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEvents = events
    .filter((e) => e.dateKey.startsWith(monthPrefix))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month, 1));

  function prevMonth() {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOfMonth }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Kalender Produksi &amp; Publikasi
          </p>
          {embedded ? (
            <h2 className="font-display mt-1 text-2xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
              {monthLabel}
            </h2>
          ) : (
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
              {monthLabel}
            </h1>
          )}
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Jadwal ditarik langsung dari deadline dan target tayang tugas aktif.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Bulan sebelumnya
          </button>
          <button
            type="button"
            onClick={() => {
              setYear(now.getFullYear());
              setMonth(now.getMonth());
            }}
            className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Hari ini
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="inline-flex h-11 items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Bulan berikutnya
          </button>
        </div>
      </div>

      {/* Desktop monthly grid */}
      <div className="hidden overflow-hidden rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] md:block">
        <div className="grid grid-cols-7 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-center text-xs font-bold text-[var(--text-muted)] uppercase">
          {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            const dateKey = day
              ? `${monthPrefix}-${String(day).padStart(2, "0")}`
              : null;
            const dayEvents = dateKey
              ? monthEvents.filter((e) => e.dateKey === dateKey)
              : [];

            return (
              <div
                key={idx}
                className="min-h-[112px] border-r border-b border-[var(--border-default)] p-2 last:border-r-0"
              >
                {day !== null && (
                  <>
                    <div className="text-xs font-bold text-[var(--text-muted)]">
                      {day}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <Link
                          key={ev.id}
                          href={`/tasks/${ev.taskId}`}
                          className={`block truncate rounded-[4px] px-1.5 py-1 text-[11px] font-semibold ${
                            ev.kind === "publish"
                              ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
                              : "bg-[var(--status-info-bg)] text-[var(--status-info-ink)]"
                          }`}
                        >
                          {ev.kind === "publish" ? "Tayang: " : "DL: "}
                          {ev.title}
                        </Link>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                          +{dayEvents.length - 3} lainnya
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda list (always visible on mobile + summary on desktop) */}
      <section aria-labelledby="calendar-agenda-heading" className="space-y-3">
        <h2
          id="calendar-agenda-heading"
          className="text-base font-bold text-[var(--text-primary)]"
        >
          Agenda {monthLabel} ({monthEvents.length})
        </h2>

        {monthEvents.length === 0 ? (
          <EmptyState
            title={`Tidak ada jadwal pada ${monthLabel}`}
            description="Tambahkan tanggal deadline atau target tayang pada tugas produksi agar muncul pada kalender."
          />
        ) : (
          <ul className="divide-y divide-[var(--border-default)] rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {monthEvents.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-bold uppercase ${
                        ev.kind === "publish"
                          ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
                          : "bg-[var(--status-info-bg)] text-[var(--status-info-ink)]"
                      }`}
                    >
                      {ev.kind === "publish" ? "Target Tayang" : "Deadline"}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {formatDate(ev.dateKey)}
                    </span>
                    <TaskStatusBadge status={ev.status} />
                  </div>
                  <Link
                    href={`/tasks/${ev.taskId}`}
                    className="mt-1 block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                  >
                    {ev.title}
                  </Link>
                </div>
                {ev.projectName && (
                  <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
                    {ev.projectName}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
