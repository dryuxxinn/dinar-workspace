import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import { isTaskOverdue } from "@/lib/utils/format";
import { sortTasksForUser, type TaskListItem } from "@/features/tasks";
import type { ActivityLogWithActor } from "@/features/activity-logs";
import type { ProfileRow, ProjectRow } from "@/types/database.types";

export interface TeamMemberWorkload {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: ProfileRow["role"];
  active_tasks: number;
  in_review_tasks: number;
  overdue_tasks: number;
}

export interface DashboardSummaryData {
  profile: ProfileRow;
  summary: {
    total_projects: number;
    total_tasks: number;
    in_production: number;
    in_review: number;
    revision: number;
    completed: number;
    overdue: number;
    progress_percent: number;
  };
  projects: Array<
    ProjectRow & {
      total_tasks: number;
      completed_tasks: number;
    }
  >;
  team_workload: TeamMemberWorkload[];
  upcoming_deadlines: TaskListItem[];
  pending_approvals: TaskListItem[];
  recent_activities: ActivityLogWithActor[];
}

export async function getDashboardSummary(): Promise<DashboardSummaryData> {
  const { supabase, profile } = await requireAuthenticatedContext();

  const [projectsRes, tasksRes, profilesRes, activitiesRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select(
        "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))"
      )
      .is("archived_at", null)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("profiles")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("activity_logs")
      .select("*, actor:profiles!activity_logs_user_id_fkey(id, full_name, role)")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (projectsRes.error) throw mapPostgresError(projectsRes.error);
  if (tasksRes.error) throw mapPostgresError(tasksRes.error);
  if (profilesRes.error) throw mapPostgresError(profilesRes.error);

  const projects = projectsRes.data ?? [];
  const allTasks = (tasksRes.data ?? []) as unknown as TaskListItem[];
  const activeScopeTasks = allTasks.filter((t) => t.status !== "cancelled");

  const inProduction = activeScopeTasks.filter((t) => t.status === "in_production").length;
  const inReview = activeScopeTasks.filter(
    (t) => t.status === "in_review" || t.status === "management_review"
  ).length;
  const revision = activeScopeTasks.filter((t) => t.status === "revision").length;
  const completed = activeScopeTasks.filter((t) => t.status === "completed").length;
  const overdue = activeScopeTasks.filter((t) =>
    isTaskOverdue(t.due_date, t.status, new Date(), t.submitted_for_review_at)
  ).length;
  const progressPercent =
    activeScopeTasks.length === 0
      ? 0
      : Math.round((completed / activeScopeTasks.length) * 100);

  const projectSummaries = projects.map((project) => {
    const related = activeScopeTasks.filter((t) => t.project_id === project.id);
    return {
      ...project,
      total_tasks: related.length,
      completed_tasks: related.filter((t) => t.status === "completed").length,
    };
  });

  const assignableProfiles = (profilesRes.data ?? []).filter(
    (p) => p.role === "creative" || p.role === "head_of_media"
  );
  const teamWorkload: TeamMemberWorkload[] = assignableProfiles.flatMap(
    (member) => {
      const memberTasks = activeScopeTasks.filter((task) =>
        task.task_assignments.some((a) => a.user_id === member.id)
      );
      if (member.role !== "creative" && memberTasks.length === 0) {
        return [];
      }
      const activeCount = memberTasks.filter(
        (t) => t.status !== "completed"
      ).length;
      const reviewCount = memberTasks.filter(
        (t) => t.status === "in_review" || t.status === "management_review"
      ).length;
      const overdueCount = memberTasks.filter((t) =>
        isTaskOverdue(t.due_date, t.status, new Date(), t.submitted_for_review_at)
      ).length;

      return [
        {
          id: member.id,
          full_name: member.full_name,
          email: member.email,
          avatar_url: member.avatar_url,
          role: member.role,
          active_tasks: activeCount,
          in_review_tasks: reviewCount,
          overdue_tasks: overdueCount,
        },
      ];
    }
  );

  const upcomingDeadlines = sortTasksForUser(
    activeScopeTasks.filter((t) => t.status !== "completed"),
    profile.id
  ).slice(0, 8);

  const pendingApprovals = isHeadOfMediaRole(profile.role)
    ? activeScopeTasks
        .filter(
          (t) => t.status === "in_review" || t.status === "management_review"
        )
        .slice(0, 8)
    : [];

  return {
    profile,
    summary: {
      total_projects: projects.length,
      total_tasks: activeScopeTasks.length,
      in_production: inProduction,
      in_review: inReview,
      revision,
      completed,
      overdue,
      progress_percent: progressPercent,
    },
    projects: projectSummaries,
    team_workload: teamWorkload,
    upcoming_deadlines: upcomingDeadlines,
    pending_approvals: pendingApprovals,
    recent_activities: (activitiesRes.data ?? []) as unknown as ActivityLogWithActor[],
  };
}
