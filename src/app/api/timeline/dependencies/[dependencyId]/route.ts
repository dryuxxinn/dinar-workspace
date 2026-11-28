import { removeTaskDependency } from "@/features/timeline";
import { handleApiError } from "@/lib/errors/app-error";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ dependencyId: string }> }
) {
  try {
    const { dependencyId } = await params;
    await removeTaskDependency(dependencyId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}
