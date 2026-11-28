import { archiveProject } from "@/features/projects";
import { handleApiError } from "@/lib/errors/app-error";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const project = await archiveProject(projectId);
    return Response.json(
      { data: project, meta: { message: "Proyek berhasil diarsipkan." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
