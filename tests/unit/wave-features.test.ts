import { afterEach, describe, expect, it } from "vitest";
import { buildTasksCsv, escapeCsvCell } from "@/lib/utils/csv";
import {
  assertRateLimit,
  checkRateLimit,
  resetInMemoryRateLimitStore,
} from "@/lib/security/rate-limit";
import { AppError } from "@/lib/errors/app-error";
import {
  createTeamMemberSchema,
  resetTeamMemberPasswordSchema,
  updateTeamMemberSchema,
} from "@/features/team/schemas/team.schema";
import {
  getTimelinePhaseForStatus,
  groupTasksByTimelinePhase,
  TIMELINE_PHASES,
} from "@/features/timeline/utils/phases";
import {
  DEFAULT_DINARKR_TEMPLATES,
  extractBriefPreviewLines,
  toVirtualPresetRows,
} from "@/features/brief-templates/constants/default-templates";
import {
  DEFAULT_NOTIFICATION_FROM_EMAIL,
  DEFAULT_WORKSPACE_APP_URL,
  escapeHtml,
  getNotificationFromEmail,
  getWorkspaceBaseUrl,
  renderWorkspaceEmailHtml,
} from "@/lib/notifications/email-notifier";
import { buildOpenApiSpec } from "@/lib/openapi/spec";
import { getDeadlineIndicator } from "@/features/tasks/utils/deadline-indicator";
import {
  getWorkspaceMonogram,
  isAllowedLogoMimeType,
  updateWorkspaceSettingsSchema,
  updateWorkspaceVisibilitySchema,
} from "@/features/workspace-settings/schemas/workspace-settings.schema";
import { sortTasksForUser } from "@/features/tasks/utils/task-sort";
import {
  ASSET_CATEGORIES,
  createWorkspaceAssetSchema,
  normalizeAssetLinks,
  updateWorkspaceAssetSchema,
} from "@/features/assets/schemas/asset.schema";
import { updateResourceSchema } from "@/features/tasks/schemas/task.schema";
import { updateTaskReviewFeedbackSchema } from "@/features/approvals";
import {
  createTaskCommentSchema,
  formatFileSize,
  isAllowedUploadMimeType,
  isMissingRelationError,
  sanitizeStorageFilename,
} from "@/features/tasks/schemas/collaboration.schema";
import { updateNotificationPreferencesSchema } from "@/features/notifications/schemas/notification.schema";

describe("Safe CSV Export Helpers", () => {
  it("neutralizes CSV formula injection payloads and quotes special characters", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+2")).toBe("'+1+2");
    expect(escapeCsvCell("-100")).toBe("'-100");
    expect(escapeCsvCell("@SUM(A1:A5)")).toBe("'@SUM(A1:A5)");
    expect(escapeCsvCell('Judul "Promo", Batch 1')).toBe(
      '"Judul ""Promo"", Batch 1"'
    );
    expect(escapeCsvCell(null)).toBe("");
  });

  it("builds UTF-8 BOM CSV with primary assignee ordered first", () => {
    const csv = buildTasksCsv([
      {
        title: "=Reels Kampanye, Q4",
        project: { name: "Brand Launch" },
        status: "in_review",
        priority: "high",
        start_date: "2026-11-01",
        due_date: "2026-11-10T10:00:00Z",
        publish_at: null,
        task_assignments: [
          { is_primary: false, profile: { full_name: "Budi" } },
          { is_primary: true, profile: { full_name: "Ayu" } },
        ],
      },
      {
        title: "Poster Ucapan HUT",
        project: null,
        custom_project_label: "Divisi HRD",
        status: "brief",
        priority: "medium",
        start_date: null,
        due_date: null,
        publish_at: null,
        task_assignments: [
          { is_primary: true, profile: { full_name: "QN Creative" } },
        ],
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"\'=Reels Kampanye, Q4"');
    expect(csv).toContain("Ayu (Utama); Budi");
    expect(csv).toContain("Menunggu QC");
    expect(csv).toContain("Tinggi");
    expect(csv).toContain("Request · Divisi HRD");
  });
});

describe("Distributed / In-Memory Rate Limiting", () => {
  afterEach(() => {
    resetInMemoryRateLimitStore();
  });

  it("enforces fixed-window limits and returns retryAfterSeconds when exceeded", async () => {
    const first = await checkRateLimit({
      key: "test:scope:user-1",
      limit: 2,
      windowSeconds: 60,
    });
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);
    expect(first.backend).toBe("memory");

    const second = await checkRateLimit({
      key: "test:scope:user-1",
      limit: 2,
      windowSeconds: 60,
    });
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = await checkRateLimit({
      key: "test:scope:user-1",
      limit: 2,
      windowSeconds: 60,
    });
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("throws 429 RATE_LIMITED AppError through assertRateLimit", async () => {
    const req = new Request("http://localhost/api/tasks/1/approve", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });

    await assertRateLimit(req, { scope: "approve", limit: 1, windowSeconds: 30 });

    await expect(
      assertRateLimit(req, { scope: "approve", limit: 1, windowSeconds: 30 })
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      statusCode: 429,
    } satisfies Partial<AppError>);
  });
});

describe("Team, Collaboration & Notification Preference Schemas", () => {
  it("validates createTeamMemberSchema and updateTeamMemberSchema", () => {
    const parsed = createTeamMemberSchema.parse({
      full_name: "  Nadya Putri ",
      email: "  NADYA@DinarKR.Internal ",
      role: "creative",
      password: "PasswordAman123",
    });
    expect(parsed.full_name).toBe("Nadya Putri");
    expect(parsed.email).toBe("nadya@dinarkr.internal");

    expect(() =>
      createTeamMemberSchema.parse({
        full_name: "A",
        email: "bukan-email",
        role: "creative",
        password: "123",
      })
    ).toThrow();

    expect(() => updateTeamMemberSchema.parse({})).toThrow();
    expect(updateTeamMemberSchema.parse({ is_active: false })).toEqual({
      is_active: false,
    });
  });

  it("sanitizes storage filenames, formats sizes, and validates MIME types", () => {
    expect(sanitizeStorageFilename("../../Draft Final (v2).png")).toBe(
      "Draft_Final_v2_.png"
    );
    expect(sanitizeStorageFilename("...")).toBe("file");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2.50 MB");
    expect(isAllowedUploadMimeType("image/png")).toBe(true);
    expect(isAllowedUploadMimeType("application/pdf")).toBe(true);
    expect(isAllowedUploadMimeType("application/x-msdownload")).toBe(false);
    expect(isMissingRelationError({ code: "42P01" })).toBe(true);
    expect(isMissingRelationError({ code: "PGRST205" })).toBe(true);
    expect(isMissingRelationError({ code: "23505" })).toBe(false);
  });

  it("validates task comment and notification preferences schemas", () => {
    expect(createTaskCommentSchema.parse({ body: "  Siap revisi hari ini  " }).body).toBe(
      "Siap revisi hari ini"
    );
    expect(() => createTaskCommentSchema.parse({ body: "   " })).toThrow();

    const pref = updateNotificationPreferencesSchema.parse({
      email_enabled: true,
      email_on_assigned: true,
      email_on_qc: false,
      email_on_deadline: true,
    });
    expect(pref.email_enabled).toBe(true);
    expect(pref.email_on_qc).toBe(false);
  });
});

describe("Timeline Phases, Standard Brief Presets & Password Reset Schema", () => {
  it("groups tasks accurately across the 5 operational timeline phases", () => {
    expect(TIMELINE_PHASES).toHaveLength(5);
    expect(getTimelinePhaseForStatus("brief")).toBe("persiapan");
    expect(getTimelinePhaseForStatus("in_production")).toBe("produksi");
    expect(getTimelinePhaseForStatus("revision")).toBe("produksi");
    expect(getTimelinePhaseForStatus("in_review")).toBe("pascaproduksi");
    expect(getTimelinePhaseForStatus("management_review")).toBe("pascaproduksi");
    expect(getTimelinePhaseForStatus("approved")).toBe("pascaproduksi");
    expect(getTimelinePhaseForStatus("ready_to_publish")).toBe("publikasi");
    expect(getTimelinePhaseForStatus("completed")).toBe("selesai");
    expect(getTimelinePhaseForStatus("cancelled")).toBeNull();

    const grouped = groupTasksByTimelinePhase([
      { id: "1", status: "brief" as const },
      { id: "2", status: "in_production" as const },
      { id: "3", status: "revision" as const },
      { id: "4", status: "in_review" as const },
      { id: "5", status: "ready_to_publish" as const },
      { id: "6", status: "completed" as const },
      { id: "7", status: "cancelled" as const },
    ]);

    expect(grouped.find((g) => g.id === "persiapan")?.items).toHaveLength(1);
    expect(grouped.find((g) => g.id === "produksi")?.items).toHaveLength(2);
    expect(grouped.find((g) => g.id === "pascaproduksi")?.items).toHaveLength(1);
    expect(grouped.find((g) => g.id === "publikasi")?.items).toHaveLength(1);
    expect(grouped.find((g) => g.id === "selesai")?.items).toHaveLength(1);
  });

  it("provides 6 standard DinarKR brief presets with 4-line preview extraction", () => {
    expect(DEFAULT_DINARKR_TEMPLATES).toHaveLength(6);
    const virtualRows = toVirtualPresetRows();
    expect(virtualRows).toHaveLength(6);
    expect(virtualRows[0]?.name).toBe("Brief desain");
    expect(virtualRows[5]?.name).toBe("Recap acara");

    for (const row of virtualRows) {
      const preview = extractBriefPreviewLines(row.brief_body, 4);
      expect(preview).toHaveLength(4);
      expect(Array.isArray(row.default_checklists)).toBe(true);
    }
  });

  it("validates resetTeamMemberPasswordSchema length and password confirmation match", () => {
    const valid = resetTeamMemberPasswordSchema.parse({
      new_password: "PasswordBaru2026!",
      confirm_password: "PasswordBaru2026!",
    });
    expect(valid.new_password).toBe("PasswordBaru2026!");

    expect(() =>
      resetTeamMemberPasswordSchema.parse({
        new_password: "PasswordBaru2026!",
        confirm_password: "BerbedaPassword!",
      })
    ).toThrow();

    expect(() =>
      resetTeamMemberPasswordSchema.parse({
        new_password: "short",
        confirm_password: "short",
      })
    ).toThrow();
  });
});

describe("Branded HTML Email Renderer (Resend)", () => {
  it("uses workspace.qncreativehub.com defaults and renders escaped HTML with CTA link", () => {
    expect(DEFAULT_NOTIFICATION_FROM_EMAIL).toContain("workspace.qncreativehub.com");
    expect(DEFAULT_WORKSPACE_APP_URL).toBe("https://workspace.qncreativehub.com");
    expect(getNotificationFromEmail()).toContain("@");
    expect(getWorkspaceBaseUrl()).toMatch(/^https?:\/\//);

    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;"
    );

    const html = renderWorkspaceEmailHtml({
      recipientName: "Salwa <Designer>",
      categoryLabel: "Penugasan & Pembaruan Tugas",
      title: "Tugas baru: Reels & Poster",
      message: "Brief siap dikerjakan.\n\nDeadline: Besok 17.00 WIB",
      ctaLabel: "Buka Tugas",
      ctaUrl: "https://workspace.qncreativehub.com/tasks/123",
    });

    expect(html).toContain("Salwa &lt;Designer&gt;");
    expect(html).toContain("Tugas baru: Reels &amp; Poster");
    expect(html).toContain("https://workspace.qncreativehub.com/tasks/123");
    expect(html).toContain("Buka Tugas");
    expect(html).not.toContain("<Designer>");
  });
});

describe("OpenAPI 3.0.3 Specification (Swagger)", () => {
  it("documents all core workspace, admin, collaboration, branding, email, and cron endpoints", () => {
    const spec = buildOpenApiSpec("https://dinar-workspace.vercel.app");
    expect(spec.openapi).toBe("3.0.3");
    expect(spec.servers[0]?.url).toBe("https://dinar-workspace.vercel.app");

    const paths = Object.keys(spec.paths);
    expect(paths.length).toBe(53);
    expect(paths).toContain("/api/auth/forgot-password");
    expect(paths).toContain("/api/dashboard");
    expect(paths).toContain("/api/profile/avatar");
    expect(paths).toContain("/api/workspace-settings");
    expect(paths).toContain("/api/workspace-settings/logo");
    expect(paths).toContain("/api/projects/{projectId}/reopen");
    expect(paths).toContain("/api/assets");
    expect(paths).toContain("/api/assets/{assetId}");
    expect(paths).toContain("/api/tasks");
    expect(paths).toContain("/api/tasks/{taskId}/management-review");
    expect(paths).toContain("/api/tasks/{taskId}/approve");
    expect(paths).toContain("/api/tasks/{taskId}/reopen");
    expect(paths).toContain("/api/tasks/{taskId}/reviews/{reviewId}");
    expect(paths).toContain("/api/tasks/{taskId}/comments");
    expect(paths).toContain("/api/tasks/{taskId}/files");
    expect(paths).toContain("/api/team/members/{userId}/password");
    expect(paths).toContain("/api/brief-templates/seed");
    expect(paths).toContain("/api/notifications/preferences");
    expect(paths).toContain("/api/notifications/test-email");
    expect(paths).toContain("/api/cron/deadline-reminders");
    expect(spec.components.schemas.UserRole.enum).toContain("marketing");
    expect(spec.components.schemas.TaskStatus.enum).toContain("management_review");
    expect(spec.paths["/api/notifications/preferences"].get.description).toContain(
      "Head of Media"
    );
  });
});

describe("Batas Waktu Indicator & Dynamic Workspace Branding Schema", () => {
  it("computes completed, overdue, red, yellow, green, none, and cancelled states accurately including early completion notes", () => {
    const now = new Date("2026-12-01T10:00:00Z");

    expect(getDeadlineIndicator("2026-11-20T10:00:00Z", "completed", now).kind).toBe("completed");
    const twoHoursEarly = getDeadlineIndicator(
      "2026-12-02T12:00:00Z",
      "completed",
      now,
      "2026-12-02T10:00:00Z"
    );
    expect(twoHoursEarly.completionNote).toBe("2 jam lebih cepat");

    const oneDayEarly = getDeadlineIndicator(
      "2026-12-03T10:00:00Z",
      "completed",
      now,
      "2026-12-02T08:00:00Z"
    );
    expect(oneDayEarly.completionNote).toBe("1 hari lebih cepat");
    expect(oneDayEarly.detail).toContain("1 hari 2 jam lebih cepat");

    const onTime = getDeadlineIndicator(
      "2026-12-02T10:00:00Z",
      "completed",
      now,
      "2026-12-02T10:00:00Z"
    );
    expect(onTime.completionNote).toBe("Tepat waktu");

    const completedLate = getDeadlineIndicator(
      "2026-12-02T10:00:00Z",
      "completed",
      now,
      "2026-12-02T13:00:00Z"
    );
    expect(completedLate.completionNote).toBe("Terlambat 3 jam");

    expect(getDeadlineIndicator("2026-12-05T10:00:00Z", "cancelled", now).kind).toBe("cancelled");
    expect(getDeadlineIndicator("2026-11-30T10:00:00Z", "revision", now).label).toBe("Tahap revisi");
    expect(
      getDeadlineIndicator(
        "2026-12-01T09:00:00Z",
        "in_review",
        now,
        null,
        "2026-12-01T08:30:00Z"
      ).label
    ).toBe("Draft tepat waktu");
    expect(getDeadlineIndicator(null, "in_production", now).kind).toBe("none");
    expect(getDeadlineIndicator("2026-11-30T10:00:00Z", "in_production", now).kind).toBe("overdue");
    expect(getDeadlineIndicator("2026-12-02T09:00:00Z", "in_production", now).kind).toBe("red");
    expect(getDeadlineIndicator("2026-12-04T10:00:00Z", "in_production", now).kind).toBe("yellow");
    expect(getDeadlineIndicator("2026-12-10T10:00:00Z", "in_production", now).kind).toBe("green");
  });

  it("validates workspace branding settings, logo MIME types, and monogram derivation", () => {
    const valid = updateWorkspaceSettingsSchema.parse({
      workspace_name: "  DinarKR  ",
      workspace_subtitle: "Media Workspace",
      tagline: "One Heart Greater Impact",
      team_hub_label: "Media",
    });
    expect(valid.workspace_name).toBe("DinarKR");
    expect(valid.tagline).toBe("One Heart Greater Impact");

    expect(() =>
      updateWorkspaceSettingsSchema.parse({
        workspace_name: "A",
        workspace_subtitle: "M",
        tagline: "",
        team_hub_label: "",
      })
    ).toThrow();

    expect(isAllowedLogoMimeType("image/png")).toBe(true);
    expect(isAllowedLogoMimeType("image/svg+xml")).toBe(true);
    expect(isAllowedLogoMimeType("application/pdf")).toBe(false);

    expect(getWorkspaceMonogram("DinarKR")).toBe("DK");
    expect(getWorkspaceMonogram("Dinar Media")).toBe("DM");
  });

  it("validates workspace cross-team visibility schema and sorts own Urgent tasks strictly above teammates", () => {
    expect(
      updateWorkspaceVisibilitySchema.parse({
        allow_cross_team_task_visibility: true,
      })
    ).toEqual({ allow_cross_team_task_visibility: true });

    expect(() =>
      updateWorkspaceVisibilitySchema.parse({
        allow_cross_team_task_visibility: "yes",
      })
    ).toThrow();

    const ME = "11111111-1111-4111-8111-111111111111";
    const OTHER = "22222222-2222-4222-8222-222222222222";

    const unsorted = [
      {
        id: "other-urgent",
        priority: "urgent" as const,
        status: "in_production" as const,
        due_date: "2026-12-01T10:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: OTHER }],
      },
      {
        id: "own-completed-urgent",
        priority: "urgent" as const,
        status: "completed" as const,
        due_date: "2026-12-01T10:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: ME }],
      },
      {
        id: "own-low",
        priority: "low" as const,
        status: "brief" as const,
        due_date: "2026-12-02T10:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: ME }],
      },
      {
        id: "other-medium",
        priority: "medium" as const,
        status: "brief" as const,
        due_date: "2026-12-01T08:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: OTHER }],
      },
      {
        id: "own-urgent-later",
        priority: "urgent" as const,
        status: "in_production" as const,
        due_date: "2026-12-05T10:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: ME }],
      },
      {
        id: "own-urgent-soon",
        priority: "urgent" as const,
        status: "brief" as const,
        due_date: "2026-12-01T09:00:00Z",
        created_at: "2026-11-29T10:00:00Z",
        task_assignments: [{ user_id: ME }],
      },
    ];

    const sortedIds = sortTasksForUser(unsorted, ME).map((t) => t.id);
    expect(sortedIds).toEqual([
      "own-urgent-soon",
      "own-urgent-later",
      "own-low",
      "own-completed-urgent",
      "other-urgent",
      "other-medium",
    ]);
  });

  it("validates workspace Drive asset creation & update schemas safely including multiple links and resource edit schema", () => {
    expect(ASSET_CATEGORIES).toContain("Brand & Logo");
    expect(ASSET_CATEGORIES).toContain("Hasil Final");

    const validSingle = createWorkspaceAssetSchema.parse({
      title: "  Brand Kit Resmi 2026  ",
      category: "Brand & Logo",
      drive_url: "https://drive.google.com/drive/folders/abc123",
      description: "  Logo PNG & SVG  ",
      project_id: null,
    });
    expect(validSingle.title).toBe("Brand Kit Resmi 2026");
    expect(validSingle.description).toBe("Logo PNG & SVG");
    expect(validSingle.links).toHaveLength(1);

    const validMulti = createWorkspaceAssetSchema.parse({
      title: "Footage Event Tahunan",
      category: "Video & Footage",
      links: [
        { label: "Kamera A", url: "https://drive.google.com/drive/folders/cam-a" },
        { label: "Kamera B", url: "https://drive.google.com/drive/folders/cam-b" },
      ],
    });
    expect(validMulti.links).toHaveLength(2);
    expect(validMulti.drive_url).toBe("https://drive.google.com/drive/folders/cam-a");

    expect(
      normalizeAssetLinks(null, "https://drive.google.com/file/d/legacy")
    ).toEqual([
      { label: "Link Drive", url: "https://drive.google.com/file/d/legacy" },
    ]);

    expect(
      createWorkspaceAssetSchema.safeParse({
        title: "Unsafe Link",
        drive_url: "javascript:alert(1)",
      }).success
    ).toBe(false);

    expect(updateWorkspaceAssetSchema.safeParse({}).success).toBe(false);
    expect(
      updateWorkspaceAssetSchema.safeParse({
        title: "Folder Footage Event (Rev 2)",
        links: [
          { label: "Export Final", url: "https://drive.google.com/file/d/final" },
        ],
      }).success
    ).toBe(true);

    expect(updateResourceSchema.safeParse({}).success).toBe(false);
    expect(
      updateResourceSchema.safeParse({
        name: "Preview Revisi 2",
        url: "https://drive.google.com/file/d/rev2",
      }).success
    ).toBe(true);

    expect(
      updateTaskReviewFeedbackSchema.safeParse({ feedback: "ab" }).success
    ).toBe(false);
    expect(
      updateTaskReviewFeedbackSchema.parse({
        feedback: "  Tambahkan slide CTA di akhir video  ",
      })
    ).toEqual({ feedback: "Tambahkan slide CTA di akhir video" });
  });
});
