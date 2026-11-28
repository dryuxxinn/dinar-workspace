import { createProject, listProjects } from "@/features/projects";
import { handleApiError } from "@/lib/errors/app-error";
import { searchParamsToRecord } from "@/lib/utils/request";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await listProjects(searchParamsToRecord(searchParams));
    return Response.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const project = await createProject(body);
    return Response.json(
      { data: project, meta: { message: "Proyek berhasil dibuat." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
