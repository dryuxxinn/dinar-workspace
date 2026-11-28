import { resubmitTaskRevision } from "@/features/workflow";
import { handleApiError } from "@/lib/errors/app-error";
import { readOptionalJsonBody } from "@/lib/utils/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const body = await readOptionalJsonBody(request);
    const data = await resubmitTaskRevision(taskId, body);
    return Response.json(
      { data, meta: { message: "Hasil revisi dikirim ulang untuk QC." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
