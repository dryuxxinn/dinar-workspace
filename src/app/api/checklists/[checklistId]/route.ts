import { deleteChecklistItem, updateChecklistItem } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ checklistId: string }> }
) {
  try {
    const { checklistId } = await params;
    const body = await request.json();
    const data = await updateChecklistItem(checklistId, body);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ checklistId: string }> }
) {
  try {
    const { checklistId } = await params;
    await deleteChecklistItem(checklistId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
