import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import {
  createDependencySchema,
  wouldCreateDependencyCycle,
} from "@/features/timeline/schemas/timeline.schema";
import type { TaskListItem } from "@/features/tasks";
import type { ProjectRow, TaskDependencyRow } from "@/types/database.types";

export interface TimelinePayload {
  tasks: TaskListItem[];
  projects: Pick<ProjectRow, "id" | "name" | "status">[];
  dependencies: TaskDependencyRow[];
  migrationPending: boolean;
}

export async function getTimelineData(): Promise<TimelinePayload> {
  const { supabase } = await requireAuthenticatedContext();

  const [tasksRes, projectsRes, depsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))"
      )
      .is("archived_at", null)
      .neq("status", "cancelled")
      .order("start_date", { ascending: true, nullsFirst: false })
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("projects")
      .select("id, name, status")
      .is("archived_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("task_dependencies")
      .select("*")
      .order("created_at", { ascending: true }),
  ]);

  if (tasksRes.error) throw mapPostgresError(tasksRes.error);
  if (projectsRes.error) throw mapPostgresError(projectsRes.error);

  // If migration 0014 has not yet been applied in Supabase, keep Timeline Gantt usable
  // and signal the UI cleanly so dependencies can be enabled after running migration 0014.
  const migrationPending = Boolean(
    depsRes.error &&
      (depsRes.error.code === "42P01" ||
        depsRes.error.code === "PGRST205" ||
        depsRes.error.message.includes("task_dependencies"))
  );

  if (depsRes.error && !migrationPending) {
    throw mapPostgresError(depsRes.error);
  }

  return {
    tasks: (tasksRes.data ?? []) as unknown as TaskListItem[],
    projects: projectsRes.data ?? [],
    dependencies: migrationPending ? [] : (depsRes.data ?? []),
    migrationPending,
  };
}

export async function addTaskDependency(
  rawInput: unknown
): Promise<TaskDependencyRow> {
  const input = createDependencySchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: existing, error: existingErr } = await supabase
    .from("task_dependencies")
    .select("task_id, depends_on_task_id");

  if (existingErr) {
    if (existingErr.code === "42P01" || existingErr.code === "PGRST205") {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel task_dependencies belum tersedia. Jalankan migrasi SQL 0014 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(existingErr);
  }

  if (
    wouldCreateDependencyCycle(
      existing ?? [],
      input.task_id,
      input.depends_on_task_id
    )
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Dependensi melingkar antar-tugas tidak diperbolehkan.",
      422
    );
  }

  const { data, error } = await supabase
    .from("task_dependencies")
    .insert({
      task_id: input.task_id,
      depends_on_task_id: input.depends_on_task_id,
      dependency_type: input.dependency_type,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Add dependency failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: input.task_id,
    action: "dependency_added",
    details: {
      depends_on_task_id: input.depends_on_task_id,
      dependency_type: input.dependency_type,
    },
  });

  return data;
}

export async function removeTaskDependency(dependencyId: string): Promise<void> {
  const id = uuidSchema.parse(dependencyId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: existing } = await supabase
    .from("task_dependencies")
    .select("id, task_id, depends_on_task_id")
    .eq("id", id)
    .single();

  const { error } = await supabase
    .from("task_dependencies")
    .delete()
    .eq("id", id);

  if (error) throw mapPostgresError(error);

  if (existing) {
    await recordActivityLog({
      supabase,
      entityType: "task",
      entityId: existing.task_id,
      action: "dependency_removed",
      details: { depends_on_task_id: existing.depends_on_task_id },
    });
  }
}
