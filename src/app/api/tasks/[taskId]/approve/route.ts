import { approveTask } from "@/features/workflow";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";
import { readOptionalJsonBody } from "@/lib/utils/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "workflow:approve",
      limit: 30,
      windowSeconds: 60,
    });
    const { taskId } = await params;
    const body = await readOptionalJsonBody(request);
    const data = await approveTask(taskId, body);
    return Response.json(
      { data, meta: { message: "Tugas telah disetujui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
