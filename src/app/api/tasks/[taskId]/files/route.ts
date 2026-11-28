import { getTaskFiles, uploadTaskFile } from "@/features/tasks";
import { AppError, handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const result = await getTaskFiles(taskId);
    return Response.json(
      {
        data: result.files,
        meta: { migration_pending: result.migrationPending },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "tasks:upload-file",
      limit: 15,
      windowSeconds: 60,
    });

    const { taskId } = await params;
    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Pilih satu file valid pada field 'file' untuk diunggah.",
        422
      );
    }

    const uploaded = await uploadTaskFile(taskId, entry);
    return Response.json(
      {
        data: uploaded,
        meta: { message: "File berhasil diunggah." },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
