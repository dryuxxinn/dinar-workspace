import { AppError, handleApiError } from "@/lib/errors/app-error";

/* [DISABLED TEMPORARILY] Endpoint File Unggahan Langsung dinonaktifkan sementara.
 * Untuk mengaktifkan kembali, buka komentar import & handler asli di bawah ini.
 *
 * import { getTaskFiles, uploadTaskFile } from "@/features/tasks";
 * import { assertRateLimit } from "@/lib/security/rate-limit";
 */

function directUploadDisabledError(): Response {
  return handleApiError(
    new AppError(
      "SERVICE_UNAVAILABLE",
      "Fitur File Unggahan Langsung sedang dinonaktifkan sementara.",
      503
    )
  );
}

export async function GET() {
  /* [DISABLED TEMPORARILY]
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
  */
  return directUploadDisabledError();
}

export async function POST() {
  /* [DISABLED TEMPORARILY]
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
  */
  return directUploadDisabledError();
}
