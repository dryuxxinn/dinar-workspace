import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { isMissingRelationError } from "@/features/tasks/schemas/collaboration.schema";

export type NotificationEmailCategory = "assigned" | "qc" | "deadline" | "security";

export const DEFAULT_NOTIFICATION_FROM_EMAIL =
  "DinarKR Media Workspace <noreply@workspace.qncreativehub.com>";
export const DEFAULT_WORKSPACE_APP_URL = "https://workspace.qncreativehub.com";

const CATEGORY_LABELS: Record<NotificationEmailCategory, string> = {
  assigned: "Penugasan & Pembaruan Tugas",
  qc: "Workflow, QC & Kolaborasi",
  deadline: "Pengingat Deadline H-1",
  security: "Keamanan & Akun Workspace",
};

export function getNotificationFromEmail(): string {
  const configured = process.env.NOTIFICATION_FROM_EMAIL?.trim();
  if (configured && configured.includes("@") && !configured.includes("example.com")) {
    return configured;
  }
  return DEFAULT_NOTIFICATION_FROM_EMAIL;
}

export function isEmailNotificationConfigured(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = getNotificationFromEmail();

  return Boolean(
    apiKey &&
      from &&
      !apiKey.includes("your-") &&
      !apiKey.includes("re_xxx") &&
      from.includes("@")
  );
}

export function getWorkspaceBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && configured.startsWith("http")) {
    return configured.replace(/\/+$/, "");
  }

  return DEFAULT_WORKSPACE_APP_URL;
}

export function buildWorkspaceActionUrl(path?: string | null): string | null {
  if (!path) return null;
  const base = getWorkspaceBaseUrl();
  if (!base) return null;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderWorkspaceEmailHtml(input: {
  recipientName: string;
  categoryLabel: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string | null;
}): string {
  const safeName = escapeHtml(input.recipientName);
  const safeCategory = escapeHtml(input.categoryLabel);
  const safeTitle = escapeHtml(input.title);
  const safeParagraphs = input.message
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 12px 0;color:#27383f;font-size:14px;line-height:1.6;">${escapeHtml(block).replace(/\r?\n/g, "<br />")}</p>`
    )
    .join("");

  const safeCtaUrl = input.ctaUrl ? escapeHtml(input.ctaUrl) : null;
  const safeCtaLabel = escapeHtml(input.ctaLabel ?? "Buka di Workspace");

  const ctaSection = safeCtaUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 8px 0;">
        <tr>
          <td style="border-radius:6px;background-color:#1d424f;">
            <a href="${safeCtaUrl}" style="display:inline-block;padding:12px 20px;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:6px;">
              ${safeCtaLabel}
            </a>
          </td>
        </tr>
      </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#f6f7f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border:1px solid #d7dfe2;border-radius:8px;overflow:hidden;">
    <tr>
      <td style="background-color:#1d424f;padding:18px 24px;">
        <p style="margin:0;color:#e9ca55;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;">
          DinarKR Media Workspace
        </p>
        <p style="margin:4px 0 0 0;color:#ffffff;font-size:13px;font-weight:600;">
          ${safeCategory}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px 0;color:#51646b;font-size:13px;">
          Halo <strong style="color:#132024;">${safeName}</strong>,
        </p>
        <h1 style="margin:0 0 14px 0;color:#132024;font-size:18px;line-height:1.35;font-weight:700;">
          ${safeTitle}
        </h1>
        ${safeParagraphs}
        ${ctaSection}
      </td>
    </tr>
    <tr>
      <td style="background-color:#f6f7f7;border-top:1px solid #e4eaec;padding:14px 24px;">
        <p style="margin:0;color:#62757c;font-size:11px;line-height:1.5;">
          Email ini dikirim otomatis oleh DinarKR Media Workspace. Anda dapat mengatur kategori notifikasi email kapan saja melalui menu Pengaturan (/settings).
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendNotificationEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{
  sent: boolean;
  messageId?: string;
  skippedReason?: string;
  errorDetail?: string;
}> {
  if (typeof window !== "undefined") {
    throw new Error("Email notifier hanya boleh dijalankan di server.");
  }

  if (!isEmailNotificationConfigured()) {
    return { sent: false, skippedReason: "email_provider_not_configured" };
  }

  const apiKey = process.env.RESEND_API_KEY!.trim();
  const from = getNotificationFromEmail();

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as { message?: string };
        if (errJson?.message) detail = errJson.message;
      } catch {
        // Ignore body parse issues
      }
      console.error("[EmailNotifier] Resend HTTP error:", response.status);
      return {
        sent: false,
        skippedReason: `http_${response.status}`,
        errorDetail: detail,
      };
    }

    const okJson = (await response.json().catch(() => ({}))) as { id?: string };
    return { sent: true, messageId: okJson.id };
  } catch (error) {
    console.error(
      "[EmailNotifier] Delivery failed:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      sent: false,
      skippedReason: "network_error",
      errorDetail: "Gagal terhubung ke server Resend.",
    };
  }
}

export async function notifyUserByEmailIfEnabled(input: {
  supabaseAdmin: SupabaseClient<Database>;
  userId: string;
  category: NotificationEmailCategory;
  subject: string;
  title?: string;
  text: string;
  actionPath?: string;
  ctaLabel?: string;
  bypassPreferences?: boolean;
}): Promise<{
  sent: boolean;
  messageId?: string;
  skippedReason?: string;
  errorDetail?: string;
}> {
  if (!isEmailNotificationConfigured()) {
    return { sent: false, skippedReason: "email_provider_not_configured" };
  }

  const { data: profile, error: profileError } = await input.supabaseAdmin
    .from("profiles")
    .select("email, full_name, is_active")
    .eq("id", input.userId)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active || !profile.email) {
    return { sent: false, skippedReason: "recipient_unavailable" };
  }

  if (!input.bypassPreferences && input.category !== "security") {
    const { data: prefs, error: prefsError } = await input.supabaseAdmin
      .from("notification_preferences")
      .select("email_enabled, email_on_assigned, email_on_qc, email_on_deadline")
      .eq("user_id", input.userId)
      .maybeSingle();

    // Opt-out default: if preferences table is not yet migrated or user has not saved custom settings,
    // default to enabled so all active team members automatically receive emails once Resend is configured.
    if (prefsError && !isMissingRelationError(prefsError)) {
      return { sent: false, skippedReason: "preferences_unavailable" };
    }

    if (prefs) {
      if (!prefs.email_enabled) {
        return { sent: false, skippedReason: "email_disabled_by_user" };
      }

      const categoryAllowed =
        input.category === "assigned"
          ? prefs.email_on_assigned
          : input.category === "qc"
            ? prefs.email_on_qc
            : prefs.email_on_deadline;

      if (!categoryAllowed) {
        return { sent: false, skippedReason: "category_disabled_by_user" };
      }
    }
  }

  const ctaUrl = buildWorkspaceActionUrl(input.actionPath);
  const heading = input.title ?? input.subject.replace(/^\[DinarKR\]\s*/i, "");
  const linkLine = ctaUrl ? `\n\nBuka langsung di Workspace:\n${ctaUrl}` : "";
  const fullText = `Halo ${profile.full_name},\n\n${input.text}${linkLine}\n\nDinarKR Media Workspace`;

  const html = renderWorkspaceEmailHtml({
    recipientName: profile.full_name,
    categoryLabel: CATEGORY_LABELS[input.category],
    title: heading,
    message: input.text,
    ctaLabel: input.ctaLabel,
    ctaUrl,
  });

  return sendNotificationEmail({
    to: profile.email,
    subject: input.subject,
    text: fullText,
    html,
  });
}

export async function notifyUsersByEmailIfEnabled(input: {
  supabaseAdmin: SupabaseClient<Database>;
  userIds: Iterable<string>;
  excludeUserId?: string;
  category: NotificationEmailCategory;
  subject: string;
  title?: string;
  text: string;
  actionPath?: string;
  ctaLabel?: string;
  bypassPreferences?: boolean;
}): Promise<number> {
  if (!isEmailNotificationConfigured()) {
    return 0;
  }

  const uniqueIds = Array.from(new Set(input.userIds)).filter(
    (id) => Boolean(id) && id !== input.excludeUserId
  );

  if (uniqueIds.length === 0) {
    return 0;
  }

  const results = await Promise.all(
    uniqueIds.map((recipientId) =>
      notifyUserByEmailIfEnabled({
        supabaseAdmin: input.supabaseAdmin,
        userId: recipientId,
        category: input.category,
        subject: input.subject,
        title: input.title,
        text: input.text,
        actionPath: input.actionPath,
        ctaLabel: input.ctaLabel,
        bypassPreferences: input.bypassPreferences,
      })
    )
  );

  return results.filter((r) => r.sent).length;
}

/**
 * Schedules email dispatch after the HTTP response finishes using Next.js 15 `after()`.
 * Falls back safely when called outside a Next.js request context (e.g., unit tests).
 */
export function scheduleEmailDispatch(task: () => Promise<void>): void {
  if (!isEmailNotificationConfigured()) {
    return;
  }

  const safeTask = async () => {
    try {
      await task();
    } catch (error) {
      console.error(
        "[EmailNotifier] Background dispatch error:",
        error instanceof Error ? error.name : "UnknownError"
      );
    }
  };

  try {
    after(safeTask);
  } catch {
    void safeTask();
  }
}
