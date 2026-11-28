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
    .eq("status", "in_review")
    .is("archived_at", null)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("updated_at", { ascending: true })
    .range(from, to);

  if (query.project_id) builder = builder.eq("project_id", query.project_id);
  if (query.priority) builder = builder.eq("priority", query.priority);

  const { data, count, error } = await builder;
  if (error) throw mapPostgresError(error);

  return {
    data: (data ?? []) as unknown as TaskListItem[],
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
