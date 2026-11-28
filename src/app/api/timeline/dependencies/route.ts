import { addTaskDependency } from "@/features/timeline";
import { handleApiError } from "@/lib/errors/app-error";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const data = await addTaskDependency(body);
    return Response.json(
      { data, meta: { message: "Dependensi tugas berhasil ditambahkan." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
