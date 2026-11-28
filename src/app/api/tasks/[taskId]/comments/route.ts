import { addTaskComment, getTaskComments } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const result = await getTaskComments(taskId);
    return Response.json(
      {
        data: result.comments,
        meta: { migration_pending: result.migrationPending },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "tasks:comment",
      limit: 30,
      windowSeconds: 60,
    });

    const { taskId } = await params;
    const body = await request.json();
    const comment = await addTaskComment(taskId, body);
    return Response.json(
      {
        data: comment,
        meta: { message: "Komentar berhasil dikirim." },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
