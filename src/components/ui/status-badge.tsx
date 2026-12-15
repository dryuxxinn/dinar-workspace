import {
  PROJECT_STATUS_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/constants/workspace";
import type {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@/types/database.types";

const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  brief: "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-default)]",
  in_production: "bg-[var(--status-info-bg)] text-[var(--status-info-ink)] border-transparent",
  in_review: "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] border-transparent",
  management_review: "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] border-[var(--status-warn-ink)]",
  revision: "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] border-transparent",
  approved: "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)] border-transparent",
  ready_to_publish: "bg-[var(--status-info-bg)] text-[var(--status-info-ink)] border-[var(--brand-primary)]",
  completed: "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)] border-[var(--status-ok-ink)]",
  cancelled: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)] line-through",
};

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  low: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)]",
  medium: "bg-[var(--status-info-bg)] text-[var(--status-info-ink)] border-transparent",
  high: "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] border-transparent",
  urgent: "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] border-transparent",
};

const PROJECT_STATUS_STYLE: Record<ProjectStatus, string> = {
  planning: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)]",
  active: "bg-[var(--status-info-bg)] text-[var(--status-info-ink)] border-transparent",
  completed: "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)] border-transparent",
  archived: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-strong)]",
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TASK_STATUS_STYLE[status]}`}
    >
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${PRIORITY_STYLE[priority]}`}
    >
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${PROJECT_STATUS_STYLE[status]}`}
    >
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}
