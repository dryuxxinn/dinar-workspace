import { markNotificationRead } from "@/features/notifications";
import { handleApiError } from "@/lib/errors/app-error";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  try {
    const { notificationId } = await params;
    const data = await markNotificationRead(notificationId);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
