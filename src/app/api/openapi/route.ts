import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { handleApiError } from "@/lib/errors/app-error";
import { buildOpenApiSpec } from "@/lib/openapi/spec";

export async function GET(request: Request) {
  try {
    await requireAuthenticatedContext();
    const { origin } = new URL(request.url);
    const spec = buildOpenApiSpec(origin);

    return Response.json(spec, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
