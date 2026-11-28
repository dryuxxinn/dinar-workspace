import { createTeamMember } from "@/features/team";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "team:create-member",
      limit: 10,
      windowSeconds: 60,
    });

    const body = await request.json();
    const data = await createTeamMember(body);

    return Response.json(
      {
        data,
        meta: {
          message: "Akun anggota tim berhasil dibuat.",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
