import {
  removeWorkspaceLogo,
  uploadWorkspaceLogo,
} from "@/features/workspace-settings";
import { AppError, handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "workspace-settings:logo-upload",
      limit: 10,
      windowSeconds: 60,
    });

    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Pilih satu file gambar logo pada field 'file'.",
        422
      );
    }

    const data = await uploadWorkspaceLogo(entry);
    return Response.json(
      {
        data,
        meta: { message: "Logo workspace berhasil diperbarui." },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "workspace-settings:logo-delete",
      limit: 10,
      windowSeconds: 60,
    });

    const data = await removeWorkspaceLogo();
    return Response.json(
      {
        data,
        meta: { message: "Logo kustom dihapus dan kembali ke monogram default." },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
