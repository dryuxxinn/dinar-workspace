import { requestTaskRevision } from "@/features/workflow";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "workflow:request-revision",
      limit: 30,
      windowSeconds: 60,
    });
    const { taskId } = await params;
    const body = await request.json();
    const data = await requestTaskRevision(taskId, body);
    return Response.json(
      { data, meta: { message: "Permintaan revisi telah dikirim." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
