import { createTaskFileDownloadUrl, deleteTaskFile } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string; fileId: string }> }
) {
  try {
    const { taskId, fileId } = await params;
    const data = await createTaskFileDownloadUrl(taskId, fileId);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string; fileId: string }> }
) {
  try {
    const { taskId, fileId } = await params;
    await deleteTaskFile(taskId, fileId);
    return Response.json(
      { meta: { message: "File berhasil dihapus." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
