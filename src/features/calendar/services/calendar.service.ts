import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import type { TaskListItem } from "@/features/tasks";

export async function getCalendarTasks(): Promise<TaskListItem[]> {
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("tasks")
    .select(
      "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))"
    )
    .is("archived_at", null)
    .neq("status", "cancelled")
    .order("due_date", { ascending: true, nullsFirst: false });

  if (error) throw mapPostgresError(error);
  return (data ?? []) as unknown as TaskListItem[];
}
