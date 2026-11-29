import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isEmailNotificationConfigured,
  notifyUserByEmailIfEnabled,
} from "@/lib/notifications/email-notifier";
import { formatDateTime } from "@/lib/utils/format";
import { buildPagination, uuidSchema } from "@/lib/validations/common";
import { isMissingRelationError } from "@/features/tasks/schemas/collaboration.schema";
import {
  listNotificationsQuerySchema,
  updateNotificationPreferencesSchema,
  type UpdateNotificationPreferencesInput,
} from "@/features/notifications/schemas/notification.schema";
import type {
  NotificationPreferenceRow,
  NotificationRow,
} from "@/types/database.types";

export const DEFAULT_NOTIFICATION_PREFERENCES: UpdateNotificationPreferencesInput = {
  email_enabled: true,
  email_on_assigned: true,
  email_on_qc: true,
  email_on_deadline: true,
};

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

export async function getNotificationPreferences(): Promise<{
  preferences: UpdateNotificationPreferencesInput;
  migrationPending: boolean;
  emailProviderConfigured: boolean;
}> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);
  const emailProviderConfigured = isEmailNotificationConfigured();

  const { data, error } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error)) {
      return {
        preferences: DEFAULT_NOTIFICATION_PREFERENCES,
        migrationPending: true,
        emailProviderConfigured,
      };
    }
    throw mapPostgresError(error);
  }

  if (!data) {
    return {
      preferences: DEFAULT_NOTIFICATION_PREFERENCES,
      migrationPending: false,
      emailProviderConfigured,
    };
  }

  return {
    preferences: {
      email_enabled: data.email_enabled,
      email_on_assigned: data.email_on_assigned,
      email_on_qc: data.email_on_qc,
      email_on_deadline: data.email_on_deadline,
    },
    migrationPending: false,
    emailProviderConfigured,
  };
}

export async function updateNotificationPreferences(
  rawInput: unknown
): Promise<NotificationPreferenceRow> {
  const input = updateNotificationPreferencesSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("notification_preferences")
    .upsert(
      {
        user_id: userId,
        email_enabled: input.email_enabled,
        email_on_assigned: input.email_on_assigned,
        email_on_qc: input.email_on_qc,
        email_on_deadline: input.email_on_deadline,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    if (isMissingRelationError(error)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel preferensi notifikasi belum tersedia. Jalankan migrasi SQL 0015 terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(error);
  }

  if (!data) {
    throw new AppError("DATABASE_ERROR", "Gagal menyimpan preferensi notifikasi.", 500);
  }

  return data;
}

export async function runDeadlineRemindersJob(): Promise<{
  checked_tasks: number;
  notifications_created: number;
  emails_sent: number;
}> {
  const admin = createAdminSupabaseClient();
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const since24HoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const { data: dueTasks, error: tasksError } = await admin
    .from("tasks")
    .select("id, title, due_date, status, task_assignments(user_id)")
    .is("archived_at", null)
    .not("status", "in", '("completed","cancelled")')
    .gte("due_date", now.toISOString())
    .lte("due_date", in24Hours.toISOString());

  if (tasksError) {
    throw mapPostgresError(tasksError);
  }

  const tasks = (dueTasks ?? []) as Array<{
    id: string;
    title: string;
    due_date: string | null;
    status: string;
    task_assignments: Array<{ user_id: string }>;
  }>;

  if (tasks.length === 0) {
    return { checked_tasks: 0, notifications_created: 0, emails_sent: 0 };
  }

  const taskIds = tasks.map((t) => t.id);
  const { data: existingNotifs, error: existingErr } = await admin
    .from("notifications")
    .select("user_id, reference_id")
    .eq("type", "deadline_approaching")
    .in("reference_id", taskIds)
    .gte("created_at", since24HoursAgo.toISOString());

  if (existingErr) {
    throw mapPostgresError(existingErr);
  }

  const alreadySent = new Set<string>(
    (existingNotifs ?? []).map((n) => `${n.user_id}:${n.reference_id ?? ""}`)
  );

  const { data: activeHeads } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "head_of_media")
    .eq("is_active", true);
  const headIds = (activeHeads ?? []).map((h) => h.id);

  const pendingInserts: Array<{
    user_id: string;
    title: string;
    message: string;
    type: string;
    reference_type: string;
    reference_id: string;
  }> = [];

  for (const task of tasks) {
    const recipientIds = new Set<string>(
      task.task_assignments.map((a) => a.user_id)
    );
    if (recipientIds.size === 0) {
      for (const headId of headIds) recipientIds.add(headId);
    }

    const formattedDue = formatDateTime(task.due_date);

    for (const recipientId of recipientIds) {
      const dedupeKey = `${recipientId}:${task.id}`;
      if (alreadySent.has(dedupeKey)) continue;
      alreadySent.add(dedupeKey);

      pendingInserts.push({
        user_id: recipientId,
        title: `Pengingat deadline H-1: ${task.title}`,
        message: `Tugas "${task.title}" memiliki tenggat pada ${formattedDue}. Pastikan progres dan aset sudah siap untuk QC.`,
        type: "deadline_approaching",
        reference_type: "task",
        reference_id: task.id,
      });
    }
  }

  if (pendingInserts.length === 0) {
    return { checked_tasks: tasks.length, notifications_created: 0, emails_sent: 0 };
  }

  const { error: insertError } = await admin
    .from("notifications")
    .insert(pendingInserts);

  if (insertError) {
    throw mapPostgresError(insertError);
  }

  let emailsSent = 0;
  for (const item of pendingInserts) {
    const emailResult = await notifyUserByEmailIfEnabled({
      supabaseAdmin: admin,
      userId: item.user_id,
      category: "deadline",
      subject: `[DinarKR] ${item.title}`,
      title: item.title,
      text: item.message,
      actionPath: `/tasks/${item.reference_id}`,
      ctaLabel: "Buka Tugas",
    });
    if (emailResult.sent) {
      emailsSent += 1;
    }
  }

  return {
    checked_tasks: tasks.length,
    notifications_created: pendingInserts.length,
    emails_sent: emailsSent,
  };
}

export async function sendTestNotificationEmail(): Promise<{
  sent: boolean;
  recipient_email: string;
  message_id?: string;
}> {
  const { profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  if (!isEmailNotificationConfigured()) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Layanan email Resend belum dikonfigurasi. Lengkapi RESEND_API_KEY dan NOTIFICATION_FROM_EMAIL di Vercel / .env.local.",
      503
    );
  }

  const admin = createAdminSupabaseClient();
  const result = await notifyUserByEmailIfEnabled({
    supabaseAdmin: admin,
    userId: profile.id,
    category: "security",
    subject: "[DinarKR] Email uji coba notifikasi berhasil",
    title: "Koneksi Notifikasi Email Resend Aktif",
    text: `Email ini dikirim atas permintaan Anda dari menu Pengaturan untuk memastikan pengiriman notifikasi ke ${profile.email} berjalan normal.`,
    actionPath: "/dashboard",
    ctaLabel: "Buka Dashboard",
    bypassPreferences: true,
  });

  if (!result.sent) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      `Pengiriman email uji coba gagal (${result.errorDetail ?? result.skippedReason ?? "unknown"}). Pastikan domain Resend sudah Verified dan email penerima valid.`,
      502
    );
  }

  return {
    sent: true,
    recipient_email: profile.email,
    message_id: result.messageId,
  };
}
