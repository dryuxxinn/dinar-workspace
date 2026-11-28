import { listNotifications } from "@/features/notifications";
import { handleApiError } from "@/lib/errors/app-error";
import { searchParamsToRecord } from "@/lib/utils/request";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await listNotifications(searchParamsToRecord(searchParams));
    return Response.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
