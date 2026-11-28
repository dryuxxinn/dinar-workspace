import { sendTestNotificationEmail } from "@/features/notifications";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "notifications:test-email",
      limit: 3,
      windowSeconds: 300,
    });

    const data = await sendTestNotificationEmail();
    return Response.json(
      {
        data,
        meta: {
          message: `Email uji coba berhasil dikirim ke ${data.recipient_email}. Periksa inbox atau folder spam Anda.`,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
