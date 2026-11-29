import { createTask, listTasks } from "@/features/tasks";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";
import { searchParamsToRecord } from "@/lib/utils/request";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await listTasks(searchParamsToRecord(searchParams));
    return Response.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "tasks:create",
      limit: 20,
      windowSeconds: 60,
    });
    const body = await request.json();
    const task = await createTask(body);
    return Response.json(
      { data: task, meta: { message: "Tugas berhasil dibuat." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
