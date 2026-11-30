import {
  deleteWorkspaceAsset,
  updateWorkspaceAsset,
} from "@/features/assets";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

interface RouteContext {
  params: Promise<{ assetId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await assertRateLimit(request, {
      scope: "assets:update",
      limit: 20,
      windowSeconds: 60,
    });
    const { assetId } = await context.params;
    const body = await request.json();
    const asset = await updateWorkspaceAsset(assetId, body);
    return Response.json(
      { data: asset, meta: { message: "Asset berhasil diperbarui." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    await assertRateLimit(request, {
      scope: "assets:delete",
      limit: 20,
      windowSeconds: 60,
    });
    const { assetId } = await context.params;
    await deleteWorkspaceAsset(assetId);
    return Response.json(
      { data: { deleted: true }, meta: { message: "Asset berhasil dihapus." } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
