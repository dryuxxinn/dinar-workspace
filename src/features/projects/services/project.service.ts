import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { buildPagination, uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import {
  notifyUsersByEmailIfEnabled,
  scheduleEmailDispatch,
} from "@/lib/notifications/email-notifier";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  createProjectSchema,
  listProjectsQuerySchema,
  updateProjectSchema,
  type CreateProjectInput,
  type ListProjectsQuery,
  type UpdateProjectInput,
} from "@/features/projects/schemas/project.schema";
import type { ProjectRow, TaskRow } from "@/types/database.types";

export interface ProjectWithStats extends ProjectRow {
  total_tasks: number;
  completed_tasks: number;
}

/**
 * Lists minimal `{ id, name }` options for all active (non-archived) workspace projects
 * so creative members creating tasks can pick existing official projects without duplicating them.
 */
export async function listActiveProjectOptions(): Promise<
  Array<Pick<ProjectRow, "id" | "name">>
> {
  await requireAuthenticatedContext();
  const admin = createAdminSupabaseClient();

  const { data, error } = await admin
    .from("projects")
    .select("id, name")
    .is("archived_at", null)
    .order("name", { ascending: true });

  if (error) {
    throw mapPostgresError(error);
  }

  return (data ?? []) as Array<Pick<ProjectRow, "id" | "name">>;
}

export async function listProjects(rawQuery: Record<string, string | undefined>) {
  const query: ListProjectsQuery = listProjectsQuerySchema.parse(rawQuery);
  const { supabase } = await requireAuthenticatedContext();

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("projects")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (query.status) {
    builder = builder.eq("status", query.status);
  } else {
    builder = builder.is("archived_at", null);
  }

  if (query.search) {
    builder = builder.ilike("name", `%${query.search}%`);
  }

  const { data: projects, count, error } = await builder;
  if (error) {
    throw mapPostgresError(error);
  }

  const projectList = projects ?? [];
  const projectIds = projectList.map((p) => p.id);

  let tasks: Pick<TaskRow, "project_id" | "status">[] = [];
  if (projectIds.length > 0) {
    const { data: taskRows } = await supabase
      .from("tasks")
      .select("project_id, status")
      .in("project_id", projectIds)
      .is("archived_at", null);
    tasks = taskRows ?? [];
  }

  const data: ProjectWithStats[] = projectList.map((project) => {
    const related = tasks.filter((t) => t.project_id === project.id && t.status !== "cancelled");
    const completed = related.filter((t) => t.status === "completed").length;
    return {
      ...project,
      total_tasks: related.length,
      completed_tasks: completed,
    };
  });

  return {
    data,
    pagination: buildPagination(query.page, query.limit, count ?? 0),
  };
}

export async function getProjectById(projectId: string) {
  const id = uuidSchema.parse(projectId);
  const { supabase } = await requireAuthenticatedContext();

  const { data: project, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !project) {
    throw new AppError("NOT_FOUND", "Proyek tidak ditemukan atau di luar cakupan akses Anda.", 404);
  }

  const { data: tasks, error: tasksError } = await supabase
    .from("tasks")
    .select(
      "*, task_assignments(id, user_id, is_primary, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))"
    )
    .eq("project_id", id)
    .is("archived_at", null)
    .order("due_date", { ascending: true, nullsFirst: false });

  if (tasksError) {
    throw mapPostgresError(tasksError);
  }

  return {
    ...project,
    tasks: tasks ?? [],
  };
}

export async function createProject(rawInput: unknown): Promise<ProjectRow> {
  const input: CreateProjectInput = createProjectSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("projects")
    .insert({
      name: input.name,
      description: input.description ?? null,
      status: input.status ?? "active",
      start_date: input.start_date ?? null,
      end_date: input.end_date ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Create project failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "project",
    entityId: data.id,
    action: "project_created",
    details: { name: data.name, status: data.status },
  });

  scheduleEmailDispatch(async () => {
    const admin = createAdminSupabaseClient();
    const { data: heads } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "head_of_media")
      .eq("is_active", true);

    await notifyUsersByEmailIfEnabled({
      supabaseAdmin: admin,
      userIds: (heads ?? []).map((h) => h.id),
      excludeUserId: userId,
      category: "assigned",
      subject: `[DinarKR] Proyek baru dibuat: ${data.name}`,
      title: `Proyek baru: ${data.name}`,
      text: `${profile.full_name} membuat proyek baru "${data.name}".`,
      actionPath: `/projects/${data.id}`,
      ctaLabel: "Buka Proyek",
    });
  });

  return data;
}

export async function updateProject(
  projectId: string,
  rawInput: unknown
): Promise<ProjectRow> {
  const id = uuidSchema.parse(projectId);
  const input: UpdateProjectInput = updateProjectSchema.parse(rawInput);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("projects")
    .update({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            ...(input.status !== "archived" ? { archived_at: null } : {}),
          }
        : {}),
      ...(input.start_date !== undefined ? { start_date: input.start_date } : {}),
      ...(input.end_date !== undefined ? { end_date: input.end_date } : {}),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Project not found" });
  }

  await recordActivityLog({
    supabase,
    entityType: "project",
    entityId: data.id,
    action: "project_updated",
    details: { name: data.name, status: data.status },
  });

  return data;
}

export async function reopenProject(projectId: string): Promise<ProjectRow> {
  const id = uuidSchema.parse(projectId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: existing, error: lookupError } = await supabase
    .from("projects")
    .select("id, name, status")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    throw mapPostgresError(lookupError);
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Proyek tidak ditemukan.", 404);
  }
  if (existing.status !== "completed" && existing.status !== "archived") {
    throw new AppError(
      "WORKFLOW_CONFLICT",
      "Hanya proyek yang berstatus Selesai atau Diarsipkan yang dapat dimulai kembali.",
      409
    );
  }

  const { data, error } = await supabase
    .from("projects")
    .update({
      status: "active",
      archived_at: null,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Reopen project failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "project",
    entityId: data.id,
    action: "project_reopened",
    details: {
      name: data.name,
      previous_status: existing.status,
      status: "active",
    },
  });

  return data;
}

export async function archiveProject(projectId: string): Promise<ProjectRow> {
  const id = uuidSchema.parse(projectId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("projects")
    .update({
      status: "archived",
      archived_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Project not found" });
  }

  await recordActivityLog({
    supabase,
    entityType: "project",
    entityId: data.id,
    action: "project_archived",
    details: { name: data.name },
  });

  return data;
}
