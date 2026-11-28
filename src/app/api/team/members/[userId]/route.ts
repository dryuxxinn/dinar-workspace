import { updateTeamMember } from "@/features/team";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "team:update-member",
      limit: 20,
      windowSeconds: 60,
    });

    const { userId } = await params;
    const body = await request.json();
    const data = await updateTeamMember(userId, body);

    return Response.json(
      {
        data,
        meta: {
          message: "Data anggota tim berhasil diperbarui.",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
