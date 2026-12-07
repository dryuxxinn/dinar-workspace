import { updateTaskReviewFeedback } from "@/features/approvals";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string; reviewId: string }> }
) {
  try {
    await assertRateLimit(request, {
      scope: "reviews:update",
      limit: 30,
      windowSeconds: 60,
    });
    const { taskId, reviewId } = await params;
    const body = await request.json();
    const data = await updateTaskReviewFeedback(taskId, reviewId, body);
    return Response.json(
      { data, meta: { message: "Catatan revisi berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
