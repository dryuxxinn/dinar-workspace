import { getDashboardSummary } from "@/features/dashboard";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const data = await getDashboardSummary();
    return Response.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
