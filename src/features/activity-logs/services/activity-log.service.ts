import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import { buildPagination } from "@/lib/validations/common";
import {
  listActivityLogsQuerySchema,
  type ListActivityLogsQuery,
} from "@/features/activity-logs/schemas/activity-log.schema";
import type { ActivityLogRow, Json, ProfileRow } from "@/types/database.types";

export interface ActivityLogWithActor extends ActivityLogRow {
  actor: Pick<ProfileRow, "id" | "full_name" | "role"> | null;
}

export async function listActivityLogs(rawQuery: Record<string, string | undefined>) {
  const query: ListActivityLogsQuery = listActivityLogsQuerySchema.parse(rawQuery);
  const { supabase } = await requireAuthenticatedContext();

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("activity_logs")
    .select(
      "*, actor:profiles!activity_logs_user_id_fkey(id, full_name, role)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (query.entity_type) builder = builder.eq("entity_type", query.entity_type);
  if (query.entity_id) builder = builder.eq("entity_id", query.entity_id);
  if (query.user_id) builder = builder.eq("user_id", query.user_id);
  if (query.date_from) builder = builder.gte("created_at", `${query.date_from}T00:00:00Z`);
  if (query.date_to) builder = builder.lte("created_at", `${query.date_to}T23:59:59Z`);

  const { data, count, error } = await builder;
  if (error) {
    throw mapPostgresError(error);
  }

  return {
    data: (data ?? []) as unknown as ActivityLogWithActor[],
    pagination: buildPagination(query.page, query.limit, count ?? 0),
  };
}

export async function recordActivityLog(params: {
  supabase: Awaited<ReturnType<typeof requireAuthenticatedContext>>["supabase"];
  entityType: string;
  entityId: string;
  action: string;
  details?: Json;
}): Promise<void> {
  const { error } = await params.supabase.rpc("log_workspace_activity", {
    p_entity_type: params.entityType,
    p_entity_id: params.entityId,
    p_action: params.action,
    p_details: params.details ?? null,
  });

  if (error) {
    console.error("[ActivityLog] Failed to write log:", error.code);
  }
}
