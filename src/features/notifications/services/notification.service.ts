import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import { buildPagination, uuidSchema } from "@/lib/validations/common";
import { listNotificationsQuerySchema } from "@/features/notifications/schemas/notification.schema";
import type { NotificationRow } from "@/types/database.types";

export async function listNotifications(
  rawQuery: Record<string, string | undefined>
) {
  const query = listNotificationsQuerySchema.parse(rawQuery);
  const { supabase, userId } = await requireAuthenticatedContext();

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("notifications")
    .select("*", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (query.is_read !== undefined) {
    builder = builder.eq("is_read", query.is_read);
  }

  const { data, count, error } = await builder;
  if (error) throw mapPostgresError(error);

  return {
    data: (data ?? []) as NotificationRow[],
    pagination: buildPagination(query.page, query.limit, count ?? 0),
  };
}

export async function markNotificationRead(
  notificationId: string
): Promise<NotificationRow> {
  const id = uuidSchema.parse(notificationId);
  const { supabase, userId } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Notification not found" });
  }

  return data;
}

export async function markAllNotificationsRead(): Promise<{ updated: boolean }> {
  const { supabase, userId } = await requireAuthenticatedContext();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) throw mapPostgresError(error);
  return { updated: true };
}
