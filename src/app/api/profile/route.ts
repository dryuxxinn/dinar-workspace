import { getCurrentProfile, updateCurrentProfile } from "@/features/auth";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    return Response.json({ data: profile }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const profile = await updateCurrentProfile(body);
    return Response.json(
      { data: profile, meta: { message: "Profil berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
