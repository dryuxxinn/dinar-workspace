import { archiveTask, getTaskDetail, updateTask } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const task = await getTaskDetail(taskId);
    return Response.json({ data: task }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const body = await request.json();
    const task = await updateTask(taskId, body);
    return Response.json(
      { data: task, meta: { message: "Tugas berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const task = await archiveTask(taskId);
    return Response.json(
      { data: task, meta: { message: "Tugas berhasil diarsipkan." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
