import {
  createWorkspaceAsset,
  listWorkspaceAssets,
} from "@/features/assets";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";
import { searchParamsToRecord } from "@/lib/utils/request";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await listWorkspaceAssets(searchParamsToRecord(searchParams));
    return Response.json(
      {
        data: result.data,
        pagination: result.pagination,
        meta: { migration_pending: result.migrationPending },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "assets:create",
      limit: 20,
      windowSeconds: 60,
    });
    const body = await request.json();
    const asset = await createWorkspaceAsset(body);
    return Response.json(
      { data: asset, meta: { message: "Asset berhasil ditambahkan." } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
