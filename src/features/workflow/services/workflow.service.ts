import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import {
  isEmailNotificationConfigured,
  notifyUserByEmailIfEnabled,
} from "@/lib/notifications/email-notifier";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/lib/validations/common";
import {
  WORKFLOW_RULES,
  type WorkflowAction,
} from "@/lib/constants/workspace";
import {
  approveTaskSchema,
  cancelTaskSchema,
  completeTaskSchema,
  readyToPublishSchema,
  requestRevisionSchema,
  resubmitRevisionSchema,
  startProductionSchema,
  submitReviewSchema,
} from "@/features/workflow/schemas/workflow.schema";
import type { TaskRow } from "@/types/database.types";

async function runAtomicWorkflowRpc(params: {
  taskId: string;
  action: WorkflowAction;
  feedback?: string;
  note?: string;
  publicationUrl?: string;
  resourceUrls?: string[];
}): Promise<TaskRow> {
  const id = uuidSchema.parse(params.taskId);
  const { supabase, profile } = await requireAuthenticatedContext();

  if (WORKFLOW_RULES[params.action].headOnly) {
    assertHeadOfMedia(profile);
  }

  const { data, error } = await supabase.rpc("transition_task_workflow", {
    p_task_id: id,
    p_action: params.action,
    p_feedback: params.feedback ?? null,
    p_note: params.note ?? null,
    p_publication_url: params.publicationUrl ?? null,
    p_resource_urls: params.resourceUrls ?? null,
  });

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Workflow transition failed" });
  }

  // Optional external email dispatch for QC events (zero overhead if Resend not configured)
  if (
    isEmailNotificationConfigured() &&
    (params.action === "submit_review" ||
      params.action === "resubmit" ||
      params.action === "request_revision" ||
      params.action === "approve")
  ) {
    try {
      const admin = createAdminSupabaseClient();
      const recipientIds = new Set<string>();

      if (params.action === "submit_review" || params.action === "resubmit") {
        const { data: heads } = await admin
          .from("profiles")
          .select("id")
          .eq("role", "head_of_media")
          .eq("is_active", true);
        for (const h of heads ?? []) {
          if (h.id !== profile.id) recipientIds.add(h.id);
        }
      } else {
        const { data: assignees } = await admin
          .from("task_assignments")
          .select("user_id")
          .eq("task_id", data.id);
        for (const a of assignees ?? []) {
          if (a.user_id !== profile.id) recipientIds.add(a.user_id);
        }
      }

      const subjectMap: Record<string, string> = {
        submit_review: `[DinarKR] Menunggu QC: ${data.title}`,
        resubmit: `[DinarKR] Revisi dikirim ulang untuk QC: ${data.title}`,
        request_revision: `[DinarKR] Revisi diminta: ${data.title}`,
        approve: `[DinarKR] Materi disetujui (QC): ${data.title}`,
      };

      const bodyDetail = params.feedback
        ? `\n\nCatatan: ${params.feedback}`
        : params.note
          ? `\n\nCatatan: ${params.note}`
          : "";

      await Promise.all(
        Array.from(recipientIds).map((recipientId) =>
          notifyUserByEmailIfEnabled({
            supabaseAdmin: admin,
            userId: recipientId,
            category: "qc",
            subject: subjectMap[params.action] ?? `[DinarKR] Pembaruan tugas: ${data.title}`,
            text: `${profile.full_name} memperbarui status tugas "${data.title}" (${params.action}).${bodyDetail}`,
          })
        )
      );
    } catch {
      // Non-fatal: workflow transition already committed atomically.
    }
  }

  return data;
}

export async function startTaskProduction(taskId: string, rawInput?: unknown) {
  const input = startProductionSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({ taskId, action: "start", note: input.note });
}

export async function submitTaskForReview(taskId: string, rawInput?: unknown) {
  const input = submitReviewSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "submit_review",
    note: input.note,
    resourceUrls: input.resource_urls,
  });
}

export async function requestTaskRevision(taskId: string, rawInput: unknown) {
  const input = requestRevisionSchema.parse(rawInput);
  return runAtomicWorkflowRpc({
    taskId,
    action: "request_revision",
    feedback: input.feedback,
  });
}

export async function resubmitTaskRevision(taskId: string, rawInput?: unknown) {
  const input = resubmitRevisionSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "resubmit",
    note: input.note,
    resourceUrls: input.resource_urls,
  });
}

export async function approveTask(taskId: string, rawInput?: unknown) {
  const input = approveTaskSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "approve",
    feedback: input.feedback,
  });
}

export async function markTaskReadyToPublish(taskId: string, rawInput?: unknown) {
  const input = readyToPublishSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "ready_to_publish",
    note: input.note,
  });
}

export async function completeTask(taskId: string, rawInput?: unknown) {
  const input = completeTaskSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "complete",
    note: input.note,
    publicationUrl: input.publication_url,
  });
}

export async function cancelTask(taskId: string, rawInput?: unknown) {
  const input = cancelTaskSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "cancel",
    note: input.note,
  });
}
