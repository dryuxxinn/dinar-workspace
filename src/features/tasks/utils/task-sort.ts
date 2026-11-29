import type { TaskPriority, TaskStatus } from "@/types/database.types";

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export interface SortableTaskLike {
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  created_at?: string | null;
  task_assignments: Array<{ user_id: string }>;
}

export function isTaskAssignedToUser(
  task: Pick<SortableTaskLike, "task_assignments">,
  currentUserId?: string | null
): boolean {
  if (!currentUserId) return false;
  return task.task_assignments.some((a) => a.user_id === currentUserId);
}

export function getTaskPriorityRank(priority: TaskPriority): number {
  return PRIORITY_RANK[priority] ?? 99;
}

function isClosedTaskStatus(status: TaskStatus): boolean {
  return status === "completed" || status === "cancelled";
}

function toTimestampOrInfinity(iso?: string | null): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

function toTimestampOrZero(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Deterministic workspace task sorting:
 * 1. Tasks assigned to the current user ALWAYS appear above teammates' tasks.
 * 2. Active tasks appear above completed / cancelled tasks within each ownership group.
 * 3. Priority order: urgent -> high -> medium -> low (Urgent tasks of the user sit at the very top).
 * 4. Nearest due_date first, then newest created_at.
 */
export function sortTasksForUser<T extends SortableTaskLike>(
  tasks: readonly T[],
  currentUserId?: string | null
): T[] {
  return [...tasks].sort((a, b) => {
    const ownA = isTaskAssignedToUser(a, currentUserId) ? 0 : 1;
    const ownB = isTaskAssignedToUser(b, currentUserId) ? 0 : 1;
    if (ownA !== ownB) return ownA - ownB;

    const closedA = isClosedTaskStatus(a.status) ? 1 : 0;
    const closedB = isClosedTaskStatus(b.status) ? 1 : 0;
    if (closedA !== closedB) return closedA - closedB;

    const prioDiff =
      getTaskPriorityRank(a.priority) - getTaskPriorityRank(b.priority);
    if (prioDiff !== 0) return prioDiff;

    const dueA = toTimestampOrInfinity(a.due_date);
    const dueB = toTimestampOrInfinity(b.due_date);
    if (dueA !== dueB) return dueA - dueB;

    return toTimestampOrZero(b.created_at) - toTimestampOrZero(a.created_at);
  });
}
