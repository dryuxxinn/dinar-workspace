import { describe, expect, it } from "vitest";
import {
  extractOwnedAvatarPath,
  isAllowedAvatarMimeType,
  matchesAvatarImageSignature,
  updateProfileSchema,
} from "@/features/auth";
import { createProjectSchema } from "@/features/projects";
import {
  addResourceSchema,
  createTaskSchema,
  formatTaskProjectLabel,
  isRequestTask,
  listTasksQuerySchema,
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

  it("validates profile avatar MIME types, binary magic bytes, and owned storage path isolation", () => {
    expect(isAllowedAvatarMimeType("image/png")).toBe(true);
    expect(isAllowedAvatarMimeType("image/jpeg")).toBe(true);
    expect(isAllowedAvatarMimeType("image/webp")).toBe(true);
    expect(isAllowedAvatarMimeType("image/svg+xml")).toBe(false);
    expect(isAllowedAvatarMimeType("application/pdf")).toBe(false);

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const htmlBytes = new TextEncoder().encode("<html><script>alert(1)</script></html>");

    expect(matchesAvatarImageSignature(pngBytes, "image/png")).toBe(true);
    expect(matchesAvatarImageSignature(jpgBytes, "image/jpeg")).toBe(true);
    expect(matchesAvatarImageSignature(webpBytes, "image/webp")).toBe(true);
    expect(matchesAvatarImageSignature(htmlBytes, "image/png")).toBe(false);
    expect(matchesAvatarImageSignature(pngBytes, "image/jpeg")).toBe(false);

    const ownedUrl = `https://example.supabase.co/storage/v1/object/public/profile-avatars/${UUID_1}/photo.png`;
    const otherUserUrl = `https://example.supabase.co/storage/v1/object/public/profile-avatars/${UUID_2}/photo.png`;
    const traversalUrl = `https://example.supabase.co/storage/v1/object/public/profile-avatars/${UUID_1}/../${UUID_2}/photo.png`;

    expect(extractOwnedAvatarPath(ownedUrl, UUID_1)).toBe(`${UUID_1}/photo.png`);
    expect(extractOwnedAvatarPath(otherUserUrl, UUID_1)).toBeNull();
    expect(extractOwnedAvatarPath(traversalUrl, UUID_1)).toBeNull();
    expect(extractOwnedAvatarPath("https://cdn.example.com/avatar.png", UUID_1)).toBeNull();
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

  it("supports Request tasks (project_id null + optional custom_project_label) and project label formatting", () => {
    const requestWithOrigin = createTaskSchema.parse({
      project_id: null,
      custom_project_label: "  Divisi HRD  ",
      title: "Poster Ucapan HUT",
      priority: "medium",
    });
    expect(requestWithOrigin.project_id).toBeNull();
    expect(requestWithOrigin.custom_project_label).toBe("Divisi HRD");

    const requestWithoutOrigin = createTaskSchema.parse({
      title: "Edit Video Dokumentasi Rapat",
      custom_project_label: "   ",
    });
    expect(requestWithoutOrigin.project_id).toBeUndefined();
    expect(requestWithoutOrigin.custom_project_label).toBeNull();

    expect(
      listTasksQuerySchema.safeParse({ project_id: "request" }).success
    ).toBe(true);
    expect(
      listTasksQuerySchema.safeParse({ project_id: UUID_1 }).success
    ).toBe(true);
    expect(
      listTasksQuerySchema.safeParse({ project_id: "invalid-id" }).success
    ).toBe(false);

    expect(formatTaskProjectLabel("Campaign Ramadhan", null)).toBe(
      "Campaign Ramadhan"
    );
    expect(formatTaskProjectLabel(null, "Divisi HRD")).toBe(
      "Request · Divisi HRD"
    );
    expect(formatTaskProjectLabel(null, null)).toBe("Request");
    expect(isRequestTask({ project_id: null })).toBe(true);
    expect(isRequestTask({ project_id: UUID_1 })).toBe(false);
  });
});
