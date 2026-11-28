import {
  createBriefTemplate,
  listBriefTemplates,
} from "@/features/brief-templates";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("include_inactive") === "true";
    const result = await listBriefTemplates({ includeInactive });
    return Response.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const data = await createBriefTemplate(body);
    return Response.json(
      { data, meta: { message: "Template brief berhasil dibuat." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
