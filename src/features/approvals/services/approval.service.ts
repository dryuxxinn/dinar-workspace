import { z } from "zod";
import { TASK_PRIORITIES } from "@/lib/constants/workspace";
import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import {
  notifyUsersByEmailIfEnabled,
  scheduleEmailDispatch,
} from "@/lib/notifications/email-notifier";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordActivityLog } from "@/features/activity-logs";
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

export const updateTaskReviewFeedbackSchema = z.object({
  feedback: z
    .string()
    .trim()
    .min(3, "Catatan revisi wajib diisi minimal 3 karakter.")
    .max(5000, "Catatan revisi maksimal 5000 karakter."),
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

function isMissingUpdatedAtColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: string; message?: string };
  return (
    candidate.code === "42703" ||
    candidate.code === "PGRST204" ||
    Boolean(candidate.message?.toLowerCase().includes("updated_at"))
  );
}

export async function updateTaskReviewFeedback(
  taskId: string,
  reviewId: string,
  rawInput: unknown
) {
  const tId = uuidSchema.parse(taskId);
  const rId = uuidSchema.parse(reviewId);
  const input = updateTaskReviewFeedbackSchema.parse(rawInput);

  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: existing, error: lookupError } = await supabase
    .from("task_reviews")
    .select("id, task_id, decision, feedback")
    .eq("id", rId)
    .eq("task_id", tId)
    .maybeSingle();

  if (lookupError) throw mapPostgresError(lookupError);
  if (!existing) {
    throw new AppError("NOT_FOUND", "Data catatan review tidak ditemukan.", 404);
  }

  const nowIso = new Date().toISOString();
  const updateRes = await supabase
    .from("task_reviews")
    .update({
      feedback: input.feedback,
      updated_at: nowIso,
    })
    .eq("id", rId)
    .eq("task_id", tId)
    .select("*, reviewer:profiles!task_reviews_reviewer_id_fkey(id, full_name)")
    .single();

  let updated = updateRes.data;
  let updateError = updateRes.error;

  if (updateError && isMissingUpdatedAtColumnError(updateError)) {
    const fallbackRes = await supabase
      .from("task_reviews")
      .update({
        feedback: input.feedback,
      })
      .eq("id", rId)
      .eq("task_id", tId)
      .select("*, reviewer:profiles!task_reviews_reviewer_id_fkey(id, full_name)")
      .single();
    updated = fallbackRes.data;
    updateError = fallbackRes.error;
  }

  if (updateError || !updated) {
    throw mapPostgresError(
      updateError ?? { message: "Gagal memperbarui catatan revisi." }
    );
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: tId,
    action: "review_feedback_updated",
    details: {
      review_id: rId,
      decision: existing.decision,
      previous_feedback: existing.feedback,
      feedback: input.feedback,
    },
  });

  // Notify assigned PICs via in-app notification & email
  const admin = createAdminSupabaseClient();
  const [{ data: taskRow }, { data: assignees }] = await Promise.all([
    admin.from("tasks").select("id, title").eq("id", tId).maybeSingle(),
    admin.from("task_assignments").select("user_id").eq("task_id", tId),
  ]);

  const taskTitle = taskRow?.title ?? "Tugas produksi";
  const recipientIds = (assignees ?? [])
    .map((a) => a.user_id)
    .filter((uid) => uid !== userId);

  if (recipientIds.length > 0) {
    await admin.from("notifications").insert(
      recipientIds.map((uid) => ({
        user_id: uid,
        title: "Catatan revisi diperbarui",
        message: `Head of Media memperbarui catatan revisi pada "${taskTitle}": ${input.feedback}`,
        type: "request_revision",
        reference_type: "task",
        reference_id: tId,
      }))
    );

    scheduleEmailDispatch(async () => {
      await notifyUsersByEmailIfEnabled({
        supabaseAdmin: admin,
        userIds: recipientIds,
        excludeUserId: userId,
        category: "qc",
        subject: `[DinarKR] Catatan revisi diperbarui: ${taskTitle}`,
        title: `Catatan revisi diperbarui: ${taskTitle}`,
        text: `${profile.full_name} memperbarui catatan revisi pada tugas "${taskTitle}".\n\nCatatan revisi terbaru:\n${input.feedback}`,
        actionPath: `/tasks/${tId}`,
        ctaLabel: "Buka Detail Tugas",
      });
    });
  }

  return updated;
}
