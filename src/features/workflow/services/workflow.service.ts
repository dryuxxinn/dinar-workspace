import {
  assertCanWriteWorkspace,
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import {
  notifyUsersByEmailIfEnabled,
  scheduleEmailDispatch,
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
  managementReviewSchema,
  readyToPublishSchema,
  reopenTaskSchema,
  requestRevisionSchema,
  resubmitRevisionSchema,
  startProductionSchema,
  submitReviewSchema,
} from "@/features/workflow/schemas/workflow.schema";
import type { TaskRow } from "@/types/database.types";

function encodeWorkflowResourceEntries(
  resourceUrls?: string[],
  resourceItems?: Array<{ name?: string; url: string }>
): string[] | undefined {
  const entries: string[] = [];
  const seenUrls = new Set<string>();

  for (const item of resourceItems ?? []) {
    const cleanUrl = item.url.trim();
    if (!cleanUrl || seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);
    const cleanName = item.name?.trim().replace(/\|\|\|/g, " ").slice(0, 200);
    entries.push(cleanName && cleanName.length >= 2 ? `${cleanName}|||${cleanUrl}` : cleanUrl);
    if (entries.length >= 10) break;
  }

  for (const rawUrl of resourceUrls ?? []) {
    if (entries.length >= 10) break;
    const cleanUrl = rawUrl.trim();
    if (!cleanUrl || seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);
    entries.push(cleanUrl);
  }

  return entries.length > 0 ? entries : undefined;
}

const ACTION_COPY: Record<
  WorkflowAction,
  { subjectPrefix: string; summary: string; targetAudience: "heads" | "assignees" }
> = {
  start: {
    subjectPrefix: "Produksi dimulai",
    summary: "memulai tahap produksi pada tugas",
    targetAudience: "heads",
  },
  submit_review: {
    subjectPrefix: "Menunggu QC",
    summary: "mengirim materi untuk pemeriksaan QC pada tugas",
    targetAudience: "heads",
  },
  resubmit: {
    subjectPrefix: "Revisi dikirim ulang (QC)",
    summary: "mengirim ulang hasil revisi untuk pemeriksaan QC pada tugas",
    targetAudience: "heads",
  },
  request_revision: {
    subjectPrefix: "Revisi diminta",
    summary: "meminta revisi pada tugas",
    targetAudience: "assignees",
  },
  management_review: {
    subjectPrefix: "Masuk Review Management",
    summary: "meneruskan materi ke tahap Review Management pada tugas",
    targetAudience: "assignees",
  },
  approve: {
    subjectPrefix: "Materi disetujui (QC)",
    summary: "menyetujui hasil QC pada tugas",
    targetAudience: "assignees",
  },
  ready_to_publish: {
    subjectPrefix: "Tugas siap tayang",
    summary: "menandai siap tayang pada tugas",
    targetAudience: "assignees",
  },
  complete: {
    subjectPrefix: "Tugas selesai",
    summary: "menandai selesai pada tugas",
    targetAudience: "assignees",
  },
  cancel: {
    subjectPrefix: "Tugas dibatalkan",
    summary: "membatalkan tugas",
    targetAudience: "assignees",
  },
  reopen: {
    subjectPrefix: "Tugas dimulai kembali",
    summary: "membuka kembali pengerjaan pada tugas",
    targetAudience: "assignees",
  },
};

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

  assertCanWriteWorkspace(profile);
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

  const copy = ACTION_COPY[params.action];
  scheduleEmailDispatch(async () => {
    const admin = createAdminSupabaseClient();
    const recipientIds: string[] = [];

    if (copy.targetAudience === "heads") {
      const { data: heads } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "head_of_media")
        .eq("is_active", true);
      for (const h of heads ?? []) {
        recipientIds.push(h.id);
      }
    } else {
      const { data: assignees } = await admin
        .from("task_assignments")
        .select("user_id")
        .eq("task_id", data.id);
      for (const a of assignees ?? []) {
        recipientIds.push(a.user_id);
      }
    }

    const extraLines: string[] = [];
    if (params.feedback?.trim()) {
      extraLines.push(`Catatan QC / Revisi:\n${params.feedback.trim()}`);
    } else if (params.note?.trim()) {
      extraLines.push(`Catatan:\n${params.note.trim()}`);
    }
    if (params.publicationUrl?.trim()) {
      extraLines.push(`Tautan Publikasi: ${params.publicationUrl.trim()}`);
    }

    const bodyText = [
      `${profile.full_name} ${copy.summary} "${data.title}".`,
      ...extraLines,
    ].join("\n\n");

    await notifyUsersByEmailIfEnabled({
      supabaseAdmin: admin,
      userIds: recipientIds,
      excludeUserId: profile.id,
      category: "qc",
      subject: `[DinarKR] ${copy.subjectPrefix}: ${data.title}`,
      title: `${copy.subjectPrefix}: ${data.title}`,
      text: bodyText,
      actionPath: `/tasks/${data.id}`,
      ctaLabel: "Buka Detail Tugas",
    });
  });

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
    resourceUrls: encodeWorkflowResourceEntries(
      input.resource_urls,
      input.resource_items
    ),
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
    resourceUrls: encodeWorkflowResourceEntries(
      input.resource_urls,
      input.resource_items
    ),
  });
}

export async function submitTaskForManagementReview(
  taskId: string,
  rawInput?: unknown
) {
  const input = managementReviewSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "management_review",
    feedback: input.feedback,
    note: input.note,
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

export async function reopenTask(taskId: string, rawInput?: unknown) {
  const input = reopenTaskSchema.parse(rawInput ?? {});
  return runAtomicWorkflowRpc({
    taskId,
    action: "reopen",
    note: input.note,
  });
}
