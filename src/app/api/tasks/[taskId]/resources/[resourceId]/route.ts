import { deleteTaskResource, updateTaskResource } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string; resourceId: string }> }
) {
  try {
    const { taskId, resourceId } = await params;
    const body = await request.json();
    const data = await updateTaskResource(taskId, resourceId, body);
    return Response.json(
      { data, meta: { message: "Tautan berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string; resourceId: string }> }
) {
  try {
    const { taskId, resourceId } = await params;
    await deleteTaskResource(taskId, resourceId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
