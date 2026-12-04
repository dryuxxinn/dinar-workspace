import { describe, expect, it } from "vitest";
import { canPerformWorkflowAction } from "@/lib/permissions/permissions";

describe("Workflow & RBAC Transition Rules", () => {
  it("allows assigned creative to start production, submit for QC, and resubmit revision", () => {
    expect(
      canPerformWorkflowAction({
        role: "creative",
        isAssigned: true,
        currentStatus: "brief",
        action: "start",
      })
    ).toEqual({ allowed: true, nextStatus: "in_production" });

    expect(
      canPerformWorkflowAction({
        role: "creative",
        isAssigned: true,
        currentStatus: "in_production",
        action: "submit_review",
      })
    ).toEqual({ allowed: true, nextStatus: "in_review" });

    expect(
      canPerformWorkflowAction({
        role: "creative",
        isAssigned: true,
        currentStatus: "revision",
        action: "resubmit",
      })
    ).toEqual({ allowed: true, nextStatus: "in_review" });
  });

  it("blocks unassigned creative from submitting QC or starting production", () => {
    const res = canPerformWorkflowAction({
      role: "creative",
      isAssigned: false,
      currentStatus: "in_production",
      action: "submit_review",
    });
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.code).toBe("FORBIDDEN");
  });

  it("forbids creative from approving, requesting revision, completing, or cancelling", () => {
    for (const action of [
      "approve",
      "request_revision",
      "ready_to_publish",
      "complete",
      "cancel",
    ] as const) {
      const res = canPerformWorkflowAction({
        role: "creative",
        isAssigned: true,
        currentStatus: "in_review",
        action,
        feedback: "Attempted creative override",
      });
      expect(res.allowed).toBe(false);
      if (!res.allowed) expect(res.code).toBe("FORBIDDEN");
    }
  });

  it("allows Head of Media operational override for submit_review and resubmit", () => {
    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "in_production",
        action: "submit_review",
      })
    ).toEqual({ allowed: true, nextStatus: "in_review" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "revision",
        action: "resubmit",
      })
    ).toEqual({ allowed: true, nextStatus: "in_review" });
  });

  it("requires feedback on request_revision, but keeps feedback optional on approve", () => {
    const missingFeedback = canPerformWorkflowAction({
      role: "head_of_media",
      isAssigned: false,
      currentStatus: "in_review",
      action: "request_revision",
      feedback: "   ",
    });
    expect(missingFeedback.allowed).toBe(false);
    if (!missingFeedback.allowed) expect(missingFeedback.code).toBe("VALIDATION_ERROR");

    const approveWithoutFeedback = canPerformWorkflowAction({
      role: "head_of_media",
      isAssigned: false,
      currentStatus: "in_review",
      action: "approve",
    });
    expect(approveWithoutFeedback).toEqual({
      allowed: true,
      nextStatus: "approved",
    });
  });

  it("blocks invalid workflow jumps such as approving from in_production or cancelling completed tasks", () => {
    const jump = canPerformWorkflowAction({
      role: "head_of_media",
      isAssigned: false,
      currentStatus: "in_production",
      action: "approve",
    });
    expect(jump.allowed).toBe(false);
    if (!jump.allowed) expect(jump.code).toBe("WORKFLOW_CONFLICT");

    const cancelCompleted = canPerformWorkflowAction({
      role: "head_of_media",
      isAssigned: false,
      currentStatus: "completed",
      action: "cancel",
    });
    expect(cancelCompleted.allowed).toBe(false);
    if (!cancelCompleted.allowed) expect(cancelCompleted.code).toBe("WORKFLOW_CONFLICT");

    const cancelActive = canPerformWorkflowAction({
      role: "head_of_media",
      isAssigned: false,
      currentStatus: "in_production",
      action: "cancel",
    });
    expect(cancelActive).toEqual({ allowed: true, nextStatus: "cancelled" });
  });

  it("allows Head of Media to choose Disetujui, Review Management, Selesai, or Minta Revisi from in_review and reopen completed tasks", () => {
    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "in_review",
        action: "management_review",
      })
    ).toEqual({ allowed: true, nextStatus: "management_review" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "in_review",
        action: "complete",
      })
    ).toEqual({ allowed: true, nextStatus: "completed" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "management_review",
        action: "approve",
      })
    ).toEqual({ allowed: true, nextStatus: "approved" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "management_review",
        action: "complete",
      })
    ).toEqual({ allowed: true, nextStatus: "completed" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "management_review",
        action: "request_revision",
        feedback: "Perlu revisi sesuai catatan manajemen.",
      })
    ).toEqual({ allowed: true, nextStatus: "revision" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "revision",
        action: "approve",
      })
    ).toEqual({ allowed: true, nextStatus: "approved" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "revision",
        action: "management_review",
      })
    ).toEqual({ allowed: true, nextStatus: "management_review" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "revision",
        action: "complete",
      })
    ).toEqual({ allowed: true, nextStatus: "completed" });

    expect(
      canPerformWorkflowAction({
        role: "head_of_media",
        isAssigned: false,
        currentStatus: "completed",
        action: "reopen",
      })
    ).toEqual({ allowed: true, nextStatus: "in_production" });

    const creativeReopen = canPerformWorkflowAction({
      role: "creative",
      isAssigned: true,
      currentStatus: "completed",
      action: "reopen",
    });
    expect(creativeReopen.allowed).toBe(false);
    if (!creativeReopen.allowed) expect(creativeReopen.code).toBe("FORBIDDEN");
  });

  it("strictly forbids Marketing role from executing any workflow action", () => {
    for (const action of [
      "start",
      "submit_review",
      "request_revision",
      "resubmit",
      "management_review",
      "approve",
      "ready_to_publish",
      "complete",
      "cancel",
      "reopen",
    ] as const) {
      const res = canPerformWorkflowAction({
        role: "marketing",
        isAssigned: true,
        currentStatus: "in_production",
        action,
        feedback: "Monitoring attempt",
      });
      expect(res.allowed).toBe(false);
      if (!res.allowed) expect(res.code).toBe("FORBIDDEN");
    }
  });
});
