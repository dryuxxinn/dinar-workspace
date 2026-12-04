import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants/workspace";
import { formatDate } from "@/lib/utils/format";
import { getDeadlineIndicator } from "@/features/tasks/utils/deadline-indicator";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import type { TaskPriority, TaskStatus } from "@/types/database.types";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV Injection) and escapes RFC 4180 quotes/commas.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;

  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }

  return safe;
}

export interface TaskCsvExportItem {
  title: string;
  project?: { name: string } | null;
  custom_project_label?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  submitted_for_review_at?: string | null;
  completed_at?: string | null;
  publish_at: string | null;
  latest_draft?: { label: string; total_links?: number } | null;
  task_assignments: Array<{
    is_primary: boolean;
    profile: { full_name: string } | null;
  }>;
}

export function buildTasksCsv(tasks: TaskCsvExportItem[]): string {
  const headers = [
    "Judul Tugas",
    "Proyek / Request",
    "PIC",
    "Status",
    "Prioritas",
    "Mulai",
    "Deadline",
    "Batas Waktu",
    "Draft Terakhir",
    "Target Tayang",
  ];

  const rows = tasks.map((task) => {
    const picNames = [...task.task_assignments]
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
      .map((a) => {
        const name = a.profile?.full_name;
        if (!name) return null;
        return a.is_primary ? `${name} (Utama)` : name;
      })
      .filter((name): name is string => Boolean(name))
      .join("; ");

    const deadlineState = getDeadlineIndicator(
      task.due_date,
      task.status,
      new Date(),
      task.completed_at,
      task.submitted_for_review_at
    );
    const deadlineText = deadlineState.completionNote
      ? `${deadlineState.label} (${deadlineState.completionNote})`
      : deadlineState.label;

    return [
      task.title,
      formatTaskProjectLabel(task.project?.name, task.custom_project_label),
      picNames || "Belum ditentukan",
      TASK_STATUS_LABELS[task.status],
      TASK_PRIORITY_LABELS[task.priority],
      task.start_date ? formatDate(task.start_date) : "",
      task.due_date ? formatDate(task.due_date) : "",
      deadlineText,
      task.latest_draft?.label ?? "Belum ada draft",
      task.publish_at ? formatDate(task.publish_at) : "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  // UTF-8 BOM ensures Excel opens Indonesian text cleanly without garbled characters
  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
