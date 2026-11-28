import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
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
