import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/features/notifications";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const result = await getNotificationPreferences();
    return Response.json(
      {
        data: result.preferences,
        meta: {
          migration_pending: result.migrationPending,
          email_provider_configured: result.emailProviderConfigured,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const updated = await updateNotificationPreferences(body);
    return Response.json(
      {
        data: updated,
        meta: { message: "Preferensi notifikasi email berhasil disimpan." },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
