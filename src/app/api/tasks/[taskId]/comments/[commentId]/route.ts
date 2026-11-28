import { deleteTaskComment } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string; commentId: string }> }
) {
  try {
    const { taskId, commentId } = await params;
    await deleteTaskComment(taskId, commentId);
    return Response.json(
      { meta: { message: "Komentar berhasil dihapus." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
