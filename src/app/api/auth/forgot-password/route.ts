import { z } from "zod";
import { handleApiError, AppError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  getWorkspaceBaseUrl,
  isEmailNotificationConfigured,
  renderWorkspaceEmailHtml,
  sendNotificationEmail,
} from "@/lib/notifications/email-notifier";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Masukkan alamat email terdaftar yang valid.")
    .max(255),
});

const GENERIC_SUCCESS_MESSAGE =
  "Jika email terdaftar dan aktif, tautan pemulihan password telah dikirim ke kotak masuk Anda. Periksa juga folder Spam/Promosi.";

function resolveRecoveryBaseUrl(request: Request): string {
  const configured = getWorkspaceBaseUrl();
  if (configured && configured.startsWith("http")) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "auth:forgot-password:ip",
      limit: 6,
      windowSeconds: 600,
    });

    if (!isSupabaseConfigured()) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Koneksi Supabase belum dikonfigurasi pada server.",
        503
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email } = forgotPasswordSchema.parse(body);

    // Secondary per-email throttle to prevent inbox flooding without exposing account existence
    await assertRateLimit(request, {
      scope: "auth:forgot-password:email",
      userId: email,
      limit: 3,
      windowSeconds: 600,
    });

    const baseUrl = resolveRecoveryBaseUrl(request);
    const hasServiceRole = Boolean(
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
        !process.env.SUPABASE_SERVICE_ROLE_KEY.includes("your-supabase")
    );

    if (hasServiceRole) {
      const admin = createAdminSupabaseClient();
      const { data: profile } = await admin
        .from("profiles")
        .select("id, full_name, email, is_active")
        .ilike("email", email)
        .maybeSingle();

      // Silent success for unknown or inactive accounts (prevents user enumeration)
      if (!profile || !profile.is_active) {
        return Response.json(
          {
            data: { sent: true },
            meta: { message: GENERIC_SUCCESS_MESSAGE },
          },
          { status: 200 }
        );
      }

      if (isEmailNotificationConfigured()) {
        const { data: linkData, error: linkError } =
          await admin.auth.admin.generateLink({
            type: "recovery",
            email: profile.email,
            options: {
              redirectTo: `${baseUrl}/auth/callback?next=/reset-password`,
            },
          });

        if (linkError || !linkData?.properties?.hashed_token) {
          console.error(
            "[ForgotPassword] generateLink failed:",
            linkError?.message ?? "Missing hashed_token"
          );
          throw new AppError(
            "SERVICE_UNAVAILABLE",
            "Tautan pemulihan belum dapat dibuat saat ini. Silakan coba beberapa saat lagi.",
            503
          );
        }

        const recoveryUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
          linkData.properties.hashed_token
        )}&type=recovery&next=${encodeURIComponent("/reset-password")}`;

        const messageBody = [
          "Kami menerima permintaan untuk mengatur ulang password akun DinarKR Media Workspace Anda.",
          "Klik tombol di bawah ini untuk membuat password baru. Tautan ini bersifat sekali pakai dan akan kedaluwarsa secara otomatis demi keamanan akun Anda.",
          "Jika Anda tidak pernah meminta pemulihan password, abaikan email ini dan password Anda tidak akan berubah.",
        ].join("\n\n");

        const html = renderWorkspaceEmailHtml({
          recipientName: profile.full_name,
          categoryLabel: "Keamanan & Pemulihan Akun",
          title: "Atur Ulang Password Akun Anda",
          message: messageBody,
          ctaLabel: "Buat Password Baru",
          ctaUrl: recoveryUrl,
        });

        const delivery = await sendNotificationEmail({
          to: profile.email,
          subject: "[DinarKR] Tautan Pemulihan Password Workspace",
          text: `Halo ${profile.full_name},\n\n${messageBody}\n\nBuat password baru melalui tautan berikut:\n${recoveryUrl}\n\nDinarKR Media Workspace`,
          html,
        });

        if (!delivery.sent) {
          console.error(
            "[ForgotPassword] Resend delivery failed:",
            delivery.skippedReason ?? "unknown",
            delivery.errorDetail ?? ""
          );
          throw new AppError(
            "SERVICE_UNAVAILABLE",
            "Gagal mengirim email pemulihan password. Hubungi Head of Media jika kendala berlanjut.",
            503
          );
        }

        return Response.json(
          {
            data: { sent: true },
            meta: { message: GENERIC_SUCCESS_MESSAGE },
          },
          { status: 200 }
        );
      }
    }

    // Fallback: use Supabase Auth SMTP when Resend or service role is unavailable
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${baseUrl}/auth/callback?next=/reset-password`,
    });

    if (error) {
      console.error("[ForgotPassword] Supabase resetPasswordForEmail failed:", error.status ?? error.message);
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Permintaan pemulihan password belum dapat diproses saat ini. Coba lagi dalam beberapa menit.",
        503
      );
    }

    return Response.json(
      {
        data: { sent: true },
        meta: { message: GENERIC_SUCCESS_MESSAGE },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
