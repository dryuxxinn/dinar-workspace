import { describe, expect, it } from "vitest";
import { updateProfileSchema } from "@/features/auth";
import { createProjectSchema } from "@/features/projects";
import {
  addResourceSchema,
  createTaskSchema,
  updateTaskSchema,
} from "@/features/tasks";
import { approveTaskSchema, requestRevisionSchema } from "@/features/workflow";

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";
const UUID_3 = "33333333-3333-4333-8333-333333333333";

describe("Validation Schemas (Zod)", () => {
  it("prevents role escalation via profile update schema", () => {
    const parsed = updateProfileSchema.safeParse({
      full_name: "Hans",
      role: "head_of_media",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects direct workflow status mutation on general PATCH updateTaskSchema", () => {
    const parsed = updateTaskSchema.safeParse({
      title: "Reels Campaign",
      status: "approved",
    });
    expect(parsed.success).toBe(false);
  });

  it("supports all 4 task priorities and enforces primary_assignee_id membership", () => {
    const valid = createTaskSchema.safeParse({
      project_id: UUID_1,
      title: "Key Visual SGS 7",
      priority: "urgent",
      start_date: "2026-11-28",
      due_date: "2026-11-30T10:00:00Z",
      assignee_ids: [UUID_2],
      primary_assignee_id: UUID_2,
    });
    expect(valid.success).toBe(true);

    const invalidPrimary = createTaskSchema.safeParse({
      project_id: UUID_1,
      title: "Key Visual SGS 7",
      priority: "urgent",
      assignee_ids: [UUID_2],
      primary_assignee_id: UUID_3,
    });
    expect(invalidPrimary.success).toBe(false);
  });

  it("rejects project end_date earlier than start_date", () => {
    const invalid = createProjectSchema.safeParse({
      name: "Campaign Akhir Tahun",
      start_date: "2026-12-10",
      end_date: "2026-12-01",
    });
    expect(invalid.success).toBe(false);
  });

  it("rejects unsafe non-HTTP URLs in task resources", () => {
    const unsafe = addResourceSchema.safeParse({
      name: "Draft Link",
      url: "javascript:alert(1)",
      resource_type: "external_link",
    });
    expect(unsafe.success).toBe(false);

    const safe = addResourceSchema.safeParse({
      name: "Folder Google Drive",
      url: "https://drive.google.com/drive/folders/example",
      resource_type: "google_drive",
    });
    expect(safe.success).toBe(true);
  });

  it("enforces required revision feedback and optional approval feedback", () => {
    expect(requestRevisionSchema.safeParse({ feedback: "" }).success).toBe(false);
    expect(
      requestRevisionSchema.safeParse({ feedback: "Tambahkan subtitle." }).success
    ).toBe(true);
    expect(approveTaskSchema.safeParse({}).success).toBe(true);
  });
});
