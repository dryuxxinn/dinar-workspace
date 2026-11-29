import { AppError, handleApiError } from "@/lib/errors/app-error";

/* [DISABLED TEMPORARILY] Endpoint unduh & hapus File Unggahan Langsung dinonaktifkan sementara.
 * Untuk mengaktifkan kembali, buka komentar import & handler asli di bawah ini.
 *
 * import { createTaskFileDownloadUrl, deleteTaskFile } from "@/features/tasks";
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
    const { taskId, fileId } = await params;
    const data = await createTaskFileDownloadUrl(taskId, fileId);
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
  */
  return directUploadDisabledError();
}

export async function DELETE() {
  /* [DISABLED TEMPORARILY]
  try {
    const { taskId, fileId } = await params;
    await deleteTaskFile(taskId, fileId);
    return Response.json(
      { meta: { message: "File berhasil dihapus." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
  */
  return directUploadDisabledError();
}
