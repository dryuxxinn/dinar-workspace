import { markAllNotificationsRead } from "@/features/notifications";
import { handleApiError } from "@/lib/errors/app-error";

export async function POST() {
  try {
    const data = await markAllNotificationsRead();
    return Response.json(
      { data, meta: { message: "Semua notifikasi ditandai telah dibaca." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
