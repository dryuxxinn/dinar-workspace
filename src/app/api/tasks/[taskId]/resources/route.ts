import { addTaskResource, getTaskResources } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const data = await getTaskResources(taskId);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const body = await request.json();
    const data = await addTaskResource(taskId, body);
    return Response.json(
      { data, meta: { message: "Referensi berhasil ditambahkan." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
