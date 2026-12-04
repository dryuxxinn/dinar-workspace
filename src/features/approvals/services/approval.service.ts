import { z } from "zod";
import { TASK_PRIORITIES } from "@/lib/constants/workspace";
import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import {
  buildPagination,
  paginationQuerySchema,
  uuidSchema,
} from "@/lib/validations/common";
import type { TaskListItem } from "@/features/tasks";

const listApprovalsQuerySchema = paginationQuerySchema.extend({
  project_id: uuidSchema.optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
});

export async function listApprovalQueue(
  rawQuery: Record<string, string | undefined>
) {
  const query = listApprovalsQuerySchema.parse(rawQuery);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("tasks")
    .select(
      "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))",
      { count: "exact" }
    )
    .in("status", ["in_review", "management_review", "approved"])
    .is("archived_at", null)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("updated_at", { ascending: true })
    .range(from, to);

  if (query.project_id) builder = builder.eq("project_id", query.project_id);
  if (query.priority) builder = builder.eq("priority", query.priority);

  const { data, count, error } = await builder;
  if (error) throw mapPostgresError(error);

  const tasks = (data ?? []) as unknown as TaskListItem[];
  const taskIds = tasks.map((t) => t.id);

  if (taskIds.length > 0) {
    const { data: resourceRows } = await supabase
      .from("task_resources")
      .select("id, task_id, name, url, resource_type, created_at")
      .in("task_id", taskIds)
      .neq("resource_type", "reference")
      .order("created_at", { ascending: false });

    const byTask = new Map<
      string,
      {
        latest: { id: string; name: string; url: string; created_at: string };
        count: number;
      }
    >();

    for (const row of resourceRows ?? []) {
      const existing = byTask.get(row.task_id);
      if (!existing) {
        byTask.set(row.task_id, {
          latest: {
            id: row.id,
            name: row.name,
            url: row.url,
            created_at: row.created_at,
          },
          count: 1,
        });
      } else {
        existing.count += 1;
      }
    }

    for (const task of tasks) {
      const info = byTask.get(task.id);
      task.latest_draft = info
        ? {
            kind: "resource",
            id: info.latest.id,
            label: info.latest.name,
            url: info.latest.url,
            created_at: info.latest.created_at,
            total_links: info.count,
          }
        : null;
    }
  }

  return {
    data: tasks,
    pagination: buildPagination(query.page, query.limit, count ?? 0),
  };
}

export async function getTaskReviews(taskId: string) {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_reviews")
    .select("*, reviewer:profiles!task_reviews_reviewer_id_fkey(id, full_name)")
    .eq("task_id", id)
    .order("reviewed_at", { ascending: false });

  if (error) throw mapPostgresError(error);
  return data ?? [];
}
