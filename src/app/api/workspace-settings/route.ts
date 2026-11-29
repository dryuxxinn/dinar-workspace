import {
  getWorkspaceBrandingState,
  updateWorkspaceBranding,
} from "@/features/workspace-settings";
import { handleApiError } from "@/lib/errors/app-error";
import { assertRateLimit } from "@/lib/security/rate-limit";

export async function GET() {
  try {
    const state = await getWorkspaceBrandingState();
    return Response.json(
      {
        data: state.branding,
        meta: {
          migration_pending: state.migrationPending,
          visibility_migration_pending: state.visibilityMigrationPending,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await assertRateLimit(request, {
      scope: "workspace-settings:update",
      limit: 15,
      windowSeconds: 60,
    });

    const body = await request.json();
    const data = await updateWorkspaceBranding(body);
    return Response.json(
      {
        data,
        meta: { message: "Pengaturan workspace berhasil diperbarui." },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
