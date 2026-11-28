import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import { isTaskOverdue } from "@/lib/utils/format";
import type { ProfileRow, TaskStatus } from "@/types/database.types";

export interface TeamMemberDetail {
  profile: ProfileRow;
  counts: {
    active: number;
    in_production: number;
    in_review: number;
    revision: number;
    completed: number;
    overdue: number;
  };
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    due_date: string | null;
    is_primary: boolean;
  }>;
}

export async function getTeamWorkload(): Promise<TeamMemberDetail[]> {
  const { supabase } = await requireAuthenticatedContext();

  const [profilesRes, tasksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("is_active", true)
      .order("role", { ascending: false })
      .order("full_name", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, title, status, due_date, task_assignments(user_id, is_primary)")
      .is("archived_at", null)
      .neq("status", "cancelled"),
  ]);

  if (profilesRes.error) throw mapPostgresError(profilesRes.error);
  if (tasksRes.error) throw mapPostgresError(tasksRes.error);

  const tasks = (tasksRes.data ?? []) as Array<{
    id: string;
    title: string;
    status: TaskStatus;
    due_date: string | null;
    task_assignments: Array<{ user_id: string; is_primary: boolean }>;
  }>;

  return (profilesRes.data ?? []).map((member) => {
    const memberTasks = tasks
      .map((task) => {
        const assignment = task.task_assignments.find((a) => a.user_id === member.id);
        if (!assignment) return null;
        return {
          id: task.id,
          title: task.title,
          status: task.status,
          due_date: task.due_date,
          is_primary: assignment.is_primary,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      profile: member,
      counts: {
        active: memberTasks.filter((t) => t.status !== "completed").length,
        in_production: memberTasks.filter((t) => t.status === "in_production").length,
        in_review: memberTasks.filter((t) => t.status === "in_review").length,
        revision: memberTasks.filter((t) => t.status === "revision").length,
        completed: memberTasks.filter((t) => t.status === "completed").length,
        overdue: memberTasks.filter((t) => isTaskOverdue(t.due_date, t.status)).length,
      },
      tasks: memberTasks,
    };
  });
}
