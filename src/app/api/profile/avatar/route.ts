import {
  removeCurrentProfileAvatar,
  uploadCurrentProfileAvatar,
} from "@/features/auth";
import { AppError, handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "profile:avatar-upload",
      limit: 10,
      windowSeconds: 60,
    });

    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Pilih satu file gambar foto profil pada field 'file'.",
        422
      );
    }

    const profile = await uploadCurrentProfileAvatar(entry);
    return Response.json(
      {
        data: profile,
        meta: {
          message: "Foto profil berhasil diunggah ke Supabase Storage.",
        },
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
      scope: "profile:avatar-delete",
      limit: 10,
      windowSeconds: 60,
    });

    const profile = await removeCurrentProfileAvatar();
    return Response.json(
      {
        data: profile,
        meta: {
          message: "Foto profil dihapus dan kembali ke avatar inisial.",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
