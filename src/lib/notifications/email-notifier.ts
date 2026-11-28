import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export type NotificationEmailCategory = "assigned" | "qc" | "deadline";

export function isEmailNotificationConfigured(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.NOTIFICATION_FROM_EMAIL?.trim();

  return Boolean(
    apiKey &&
      from &&
      !apiKey.includes("your-") &&
      !apiKey.includes("re_xxx") &&
      from.includes("@")
  );
}

export async function sendNotificationEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; skippedReason?: string }> {
  if (typeof window !== "undefined") {
    throw new Error("Email notifier hanya boleh dijalankan di server.");
  }

  if (!isEmailNotificationConfigured()) {
    return { sent: false, skippedReason: "email_provider_not_configured" };
  }

  const apiKey = process.env.RESEND_API_KEY!.trim();
  const from = process.env.NOTIFICATION_FROM_EMAIL!.trim();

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
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("[EmailNotifier] Resend HTTP error:", response.status);
      return { sent: false, skippedReason: `http_${response.status}` };
    }

    return { sent: true };
  } catch (error) {
    console.error(
      "[EmailNotifier] Delivery failed:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return { sent: false, skippedReason: "network_error" };
  }
}

export async function notifyUserByEmailIfEnabled(input: {
  supabaseAdmin: SupabaseClient<Database>;
  userId: string;
  category: NotificationEmailCategory;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; skippedReason?: string }> {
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

  const { data: prefs, error: prefsError } = await input.supabaseAdmin
    .from("notification_preferences")
    .select("email_enabled, email_on_assigned, email_on_qc, email_on_deadline")
    .eq("user_id", input.userId)
    .maybeSingle();

  if (prefsError) {
    return { sent: false, skippedReason: "preferences_unavailable" };
  }

  if (!prefs || !prefs.email_enabled) {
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

  return sendNotificationEmail({
    to: profile.email,
    subject: input.subject,
    text: `Halo ${profile.full_name},\n\n${input.text}\n\nDinarKR Media Workspace`,
  });
}
