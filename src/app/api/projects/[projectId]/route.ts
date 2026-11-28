import { getProjectById, updateProject } from "@/features/projects";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const project = await getProjectById(projectId);
    return Response.json({ data: project }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const body = await request.json();
    const project = await updateProject(projectId, body);
    return Response.json(
      { data: project, meta: { message: "Proyek berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
