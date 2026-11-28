import {
  removeTaskAssignment,
  setPrimaryTaskAssignee,
} from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string; userId: string }> }
) {
  try {
    const { taskId, userId } = await params;
    const body = await request.json();
    const data = await setPrimaryTaskAssignee(taskId, userId, body);
    return Response.json(
      { data, meta: { message: "PIC utama berhasil ditetapkan." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string; userId: string }> }
) {
  try {
    const { taskId, userId } = await params;
    await removeTaskAssignment(taskId, userId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
