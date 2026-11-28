import { getTimelineData } from "@/features/timeline";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const data = await getTimelineData();
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
