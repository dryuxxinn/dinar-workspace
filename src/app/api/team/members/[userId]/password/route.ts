import { resetTeamMemberPassword } from "@/features/team";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "team:reset-password",
      limit: 10,
      windowSeconds: 60,
    });

    const { userId } = await params;
    const body = await request.json();
    const data = await resetTeamMemberPassword(userId, body);

    return Response.json(
      {
        data,
        meta: {
          message: `Password untuk "${data.full_name}" berhasil diperbarui.`,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
