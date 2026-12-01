import { reopenProject } from "@/features/projects";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "projects:reopen",
      limit: 20,
      windowSeconds: 60,
    });
    const { projectId } = await params;
    const project = await reopenProject(projectId);
    return Response.json(
      { data: project, meta: { message: "Proyek berhasil dimulai kembali." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
