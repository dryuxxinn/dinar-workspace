import type {
  ProjectStatus,
  ResourceType,
  TaskPriority,
  TaskStatus,
  UserRole,
} from "@/types/database.types";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const WORKSPACE_FALLBACK_POLL_MS = 30_000;

export const USER_ROLES = [
  "head_of_media",
  "creative",
  "marketing",
] as const satisfies readonly UserRole[];

export const PROJECT_STATUSES = [
  "planning",
  "active",
  "completed",
  "archived",
] as const satisfies readonly ProjectStatus[];

export const TASK_STATUSES = [
  "brief",
  "in_production",
  "in_review",
  "management_review",
  "revision",
  "approved",
  "ready_to_publish",
  "completed",
  "cancelled",
] as const satisfies readonly TaskStatus[];

export const TASK_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const satisfies readonly TaskPriority[];

export const RESOURCE_TYPES = [
  "google_drive",
  "external_link",
  "reference",
] as const satisfies readonly ResourceType[];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  brief: "Brief",
  in_production: "Dalam Produksi",
  in_review: "Menunggu QC",
  management_review: "Review Management",
  revision: "Revisi",
  approved: "Disetujui",
  ready_to_publish: "Siap Tayang",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
  urgent: "Mendesak",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Perencanaan",
  active: "Aktif",
  completed: "Selesai",
  archived: "Diarsipkan",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  head_of_media: "Head of Media",
  creative: "Tim Kreatif",
  marketing: "Marketing",
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  google_drive: "Google Drive",
  external_link: "Tautan Eksternal",
  reference: "Referensi",
};

export type WorkflowAction =
  | "start"
  | "submit_review"
  | "request_revision"
  | "resubmit"
  | "management_review"
  | "approve"
  | "ready_to_publish"
  | "complete"
  | "cancel"
  | "reopen";

export interface WorkflowRule {
  action: WorkflowAction;
  allowedFrom: readonly TaskStatus[];
  nextStatus: TaskStatus;
  headOnly: boolean;
  requiresFeedback: boolean;
}

export const WORKFLOW_RULES: Record<WorkflowAction, WorkflowRule> = {
  start: {
    action: "start",
    allowedFrom: ["brief"],
    nextStatus: "in_production",
    headOnly: false,
    requiresFeedback: false,
  },
  submit_review: {
    action: "submit_review",
    allowedFrom: ["in_production"],
    nextStatus: "in_review",
    headOnly: false,
    requiresFeedback: false,
  },
  request_revision: {
    action: "request_revision",
    allowedFrom: ["in_review", "management_review"],
    nextStatus: "revision",
    headOnly: true,
    requiresFeedback: true,
  },
  resubmit: {
    action: "resubmit",
    allowedFrom: ["revision"],
    nextStatus: "in_review",
    headOnly: false,
    requiresFeedback: false,
  },
  management_review: {
    action: "management_review",
    allowedFrom: ["in_review", "revision"],
    nextStatus: "management_review",
    headOnly: true,
    requiresFeedback: false,
  },
  approve: {
    action: "approve",
    allowedFrom: ["in_review", "management_review", "revision"],
    nextStatus: "approved",
    headOnly: true,
    requiresFeedback: false,
  },
  ready_to_publish: {
    action: "ready_to_publish",
    allowedFrom: ["approved"],
    nextStatus: "ready_to_publish",
    headOnly: true,
    requiresFeedback: false,
  },
  complete: {
    action: "complete",
    allowedFrom: [
      "in_review",
      "management_review",
      "revision",
      "approved",
      "ready_to_publish",
    ],
    nextStatus: "completed",
    headOnly: true,
    requiresFeedback: false,
  },
  cancel: {
    action: "cancel",
    allowedFrom: [
      "brief",
      "in_production",
      "in_review",
      "management_review",
      "revision",
      "approved",
      "ready_to_publish",
    ],
    nextStatus: "cancelled",
    headOnly: true,
    requiresFeedback: false,
  },
  reopen: {
    action: "reopen",
    allowedFrom: ["completed", "cancelled"],
    nextStatus: "in_production",
    headOnly: true,
    requiresFeedback: false,
  },
};
