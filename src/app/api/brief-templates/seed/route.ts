import { seedDefaultBriefTemplates } from "@/features/brief-templates";
import { handleApiError } from "@/lib/errors/app-error";

export async function POST() {
  try {
    const result = await seedDefaultBriefTemplates();
    return Response.json(
      {
        data: result,
        meta: {
          message:
            result.created_count > 0
              ? `${result.created_count} template standar DinarKR berhasil ditambahkan.`
              : "Seluruh 6 template standar DinarKR sudah tersedia.",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
