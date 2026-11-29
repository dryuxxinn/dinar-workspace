import { randomUUID } from "node:crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { createRequestCache } from "@/lib/utils/request-cache";
import { recordActivityLog } from "@/features/activity-logs";
import {
  isMissingRelationError,
  sanitizeStorageFilename,
} from "@/features/tasks/schemas/collaboration.schema";
import {
  DEFAULT_WORKSPACE_BRANDING,
  isAllowedLogoMimeType,
  MAX_LOGO_BYTES,
  updateWorkspaceSettingsSchema,
  updateWorkspaceVisibilitySchema,
  WORKSPACE_BRANDING_BUCKET,
  type WorkspaceBranding,
} from "@/features/workspace-settings/schemas/workspace-settings.schema";

export interface WorkspaceBrandingState {
  branding: WorkspaceBranding;
  migrationPending: boolean;
  visibilityMigrationPending: boolean;
}

function isMissingVisibilityColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return Boolean(
    error.message?.toLowerCase().includes("allow_cross_team_task_visibility")
  );
}

function getEnvFallbackLogoUrl(): string | null {
  const fromEnv = process.env.NEXT_PUBLIC_BRAND_LOGO_URL?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : null;
}

export const getWorkspaceBrandingState = createRequestCache(
  async (): Promise<WorkspaceBrandingState> => {
    const envLogo = getEnvFallbackLogoUrl();
    const fallback: WorkspaceBranding = {
      ...DEFAULT_WORKSPACE_BRANDING,
      logo_url: envLogo,
    };

    if (!isSupabaseConfigured()) {
      return {
        branding: fallback,
        migrationPending: false,
        visibilityMigrationPending: false,
      };
    }

    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("workspace_settings")
        .select(
          "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url, allow_cross_team_task_visibility"
        )
        .eq("id", "default")
        .maybeSingle();

      if (error) {
        if (isMissingRelationError(error)) {
          return {
            branding: fallback,
            migrationPending: true,
            visibilityMigrationPending: true,
          };
        }

        // Graceful fallback when migration 0016 is present but 0020 column is not yet applied
        if (isMissingVisibilityColumnError(error)) {
          const legacyRes = await supabase
            .from("workspace_settings")
            .select(
              "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url"
            )
            .eq("id", "default")
            .maybeSingle();

          if (legacyRes.data) {
            return {
              branding: {
                workspace_name:
                  legacyRes.data.workspace_name ||
                  DEFAULT_WORKSPACE_BRANDING.workspace_name,
                workspace_subtitle:
                  legacyRes.data.workspace_subtitle ||
                  DEFAULT_WORKSPACE_BRANDING.workspace_subtitle,
                tagline:
                  legacyRes.data.tagline || DEFAULT_WORKSPACE_BRANDING.tagline,
                team_hub_label:
                  legacyRes.data.team_hub_label ||
                  DEFAULT_WORKSPACE_BRANDING.team_hub_label,
                logo_url: legacyRes.data.logo_url ?? envLogo,
                allow_cross_team_task_visibility: false,
              },
              migrationPending: false,
              visibilityMigrationPending: true,
            };
          }

          return {
            branding: fallback,
            migrationPending: false,
            visibilityMigrationPending: true,
          };
        }

        return {
          branding: fallback,
          migrationPending: false,
          visibilityMigrationPending: false,
        };
      }

      if (!data) {
        return {
          branding: fallback,
          migrationPending: false,
          visibilityMigrationPending: false,
        };
      }

      return {
        branding: {
          workspace_name:
            data.workspace_name || DEFAULT_WORKSPACE_BRANDING.workspace_name,
          workspace_subtitle:
            data.workspace_subtitle ||
            DEFAULT_WORKSPACE_BRANDING.workspace_subtitle,
          tagline: data.tagline || DEFAULT_WORKSPACE_BRANDING.tagline,
          team_hub_label:
            data.team_hub_label || DEFAULT_WORKSPACE_BRANDING.team_hub_label,
          logo_url: data.logo_url ?? envLogo,
          allow_cross_team_task_visibility: Boolean(
            data.allow_cross_team_task_visibility
          ),
        },
        migrationPending: false,
        visibilityMigrationPending: false,
      };
    } catch {
      return {
        branding: fallback,
        migrationPending: false,
        visibilityMigrationPending: false,
      };
    }
  }
);

export async function getWorkspaceBranding(): Promise<WorkspaceBranding> {
  const state = await getWorkspaceBrandingState();
  return state.branding;
}

export async function updateWorkspaceBranding(
  rawInput: unknown
): Promise<WorkspaceBranding> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  // Support visibility-only updates cleanly on PATCH /api/workspace-settings
  const visibilityOnly = updateWorkspaceVisibilitySchema.safeParse(rawInput);
  if (visibilityOnly.success) {
    const current = await getWorkspaceBrandingState();
    const { data, error } = await supabase
      .from("workspace_settings")
      .upsert(
        {
          id: "default",
          workspace_name: current.branding.workspace_name,
          workspace_subtitle: current.branding.workspace_subtitle,
          tagline: current.branding.tagline,
          team_hub_label: current.branding.team_hub_label,
          allow_cross_team_task_visibility:
            visibilityOnly.data.allow_cross_team_task_visibility,
          updated_by: userId,
        },
        { onConflict: "id" }
      )
      .select(
        "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url, allow_cross_team_task_visibility"
      )
      .single();

    if (error) {
      if (isMissingRelationError(error) || isMissingVisibilityColumnError(error)) {
        throw new AppError(
          "SERVICE_UNAVAILABLE",
          "Kolom visibilitas lintas tim belum tersedia di database. Jalankan migrasi SQL 0020 di Supabase terlebih dahulu.",
          503
        );
      }
      throw mapPostgresError(error);
    }

    if (!data) {
      throw new AppError(
        "DATABASE_ERROR",
        "Gagal menyimpan aturan visibilitas workspace.",
        500
      );
    }

    await recordActivityLog({
      supabase,
      entityType: "workspace_settings",
      entityId: userId,
      action: "workspace_visibility_updated",
      details: {
        allow_cross_team_task_visibility: data.allow_cross_team_task_visibility,
      },
    });

    return {
      workspace_name: data.workspace_name,
      workspace_subtitle: data.workspace_subtitle,
      tagline: data.tagline,
      team_hub_label: data.team_hub_label,
      logo_url: data.logo_url,
      allow_cross_team_task_visibility: Boolean(
        data.allow_cross_team_task_visibility
      ),
    };
  }

  const input = updateWorkspaceSettingsSchema.parse(rawInput);
  const patchPayload: {
    id: string;
    workspace_name: string;
    workspace_subtitle: string;
    tagline: string;
    team_hub_label: string;
    allow_cross_team_task_visibility?: boolean;
    updated_by: string;
  } = {
    id: "default",
    workspace_name: input.workspace_name,
    workspace_subtitle: input.workspace_subtitle,
    tagline: input.tagline,
    team_hub_label: input.team_hub_label,
    updated_by: userId,
  };

  if (input.allow_cross_team_task_visibility !== undefined) {
    patchPayload.allow_cross_team_task_visibility =
      input.allow_cross_team_task_visibility;
  }

  const { data, error } = await supabase
    .from("workspace_settings")
    .upsert(patchPayload, { onConflict: "id" })
    .select(
      "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url, allow_cross_team_task_visibility"
    )
    .single();

  if (error) {
    if (isMissingRelationError(error)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel workspace_settings belum tersedia. Jalankan migrasi SQL 0016 di Supabase terlebih dahulu.",
        503
      );
    }
    if (isMissingVisibilityColumnError(error)) {
      const legacyUpsert = await supabase
        .from("workspace_settings")
        .upsert(
          {
            id: "default",
            workspace_name: input.workspace_name,
            workspace_subtitle: input.workspace_subtitle,
            tagline: input.tagline,
            team_hub_label: input.team_hub_label,
            updated_by: userId,
          },
          { onConflict: "id" }
        )
        .select(
          "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url"
        )
        .single();

      if (legacyUpsert.error || !legacyUpsert.data) {
        throw legacyUpsert.error
          ? mapPostgresError(legacyUpsert.error)
          : new AppError(
              "DATABASE_ERROR",
              "Gagal menyimpan pengaturan identitas workspace.",
              500
            );
      }

      await recordActivityLog({
        supabase,
        entityType: "workspace_settings",
        entityId: userId,
        action: "workspace_branding_updated",
        details: {
          workspace_name: legacyUpsert.data.workspace_name,
          tagline: legacyUpsert.data.tagline,
        },
      });

      return {
        workspace_name: legacyUpsert.data.workspace_name,
        workspace_subtitle: legacyUpsert.data.workspace_subtitle,
        tagline: legacyUpsert.data.tagline,
        team_hub_label: legacyUpsert.data.team_hub_label,
        logo_url: legacyUpsert.data.logo_url,
        allow_cross_team_task_visibility: false,
      };
    }
    throw mapPostgresError(error);
  }

  if (!data) {
    throw new AppError(
      "DATABASE_ERROR",
      "Gagal menyimpan pengaturan identitas workspace.",
      500
    );
  }

  await recordActivityLog({
    supabase,
    entityType: "workspace_settings",
    entityId: userId,
    action: "workspace_branding_updated",
    details: {
      workspace_name: data.workspace_name,
      tagline: data.tagline,
    },
  });

  return {
    workspace_name: data.workspace_name,
    workspace_subtitle: data.workspace_subtitle,
    tagline: data.tagline,
    team_hub_label: data.team_hub_label,
    logo_url: data.logo_url,
    allow_cross_team_task_visibility: Boolean(
      data.allow_cross_team_task_visibility
    ),
  };
}

export async function uploadWorkspaceLogo(file: File): Promise<WorkspaceBranding> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  if (!file || typeof file.arrayBuffer !== "function" || file.size <= 0) {
    throw new AppError("VALIDATION_ERROR", "File logo tidak valid atau kosong.", 422);
  }

  if (file.size > MAX_LOGO_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Ukuran file logo melebihi batas maksimal 2 MB.",
      422
    );
  }

  const mimeType = file.type || "application/octet-stream";
  if (!isAllowedLogoMimeType(mimeType)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Format logo harus berupa gambar PNG, JPG, WEBP, atau SVG.",
      422
    );
  }

  const { data: currentRow, error: lookupError } = await supabase
    .from("workspace_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (lookupError && isMissingRelationError(lookupError)) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Tabel workspace_settings belum tersedia. Jalankan migrasi SQL 0016 di Supabase terlebih dahulu.",
      503
    );
  }

  const safeName = sanitizeStorageFilename(file.name);
  const objectPath = `logo/${randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(WORKSPACE_BRANDING_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
      cacheControl: "3600",
    });

  if (uploadError) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Gagal mengunggah logo ke bucket 'workspace-branding'. Pastikan migrasi SQL 0016 sudah dijalankan.",
      503
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(WORKSPACE_BRANDING_BUCKET).getPublicUrl(objectPath);

  const { data: updated, error: updateError } = await supabase
    .from("workspace_settings")
    .upsert(
      {
        id: "default",
        workspace_name:
          currentRow?.workspace_name ?? DEFAULT_WORKSPACE_BRANDING.workspace_name,
        workspace_subtitle:
          currentRow?.workspace_subtitle ??
          DEFAULT_WORKSPACE_BRANDING.workspace_subtitle,
        tagline: currentRow?.tagline ?? DEFAULT_WORKSPACE_BRANDING.tagline,
        team_hub_label:
          currentRow?.team_hub_label ?? DEFAULT_WORKSPACE_BRANDING.team_hub_label,
        logo_url: publicUrl,
        logo_path: objectPath,
        updated_by: userId,
      },
      { onConflict: "id" }
    )
    .select(
      "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url"
    )
    .single();

  if (updateError || !updated) {
    await supabase.storage
      .from(WORKSPACE_BRANDING_BUCKET)
      .remove([objectPath])
      .catch(() => undefined);
    throw updateError
      ? mapPostgresError(updateError)
      : new AppError("DATABASE_ERROR", "Gagal menyimpan URL logo.", 500);
  }

  if (currentRow?.logo_path && currentRow.logo_path !== objectPath) {
    await supabase.storage
      .from(WORKSPACE_BRANDING_BUCKET)
      .remove([currentRow.logo_path])
      .catch(() => undefined);
  }

  await recordActivityLog({
    supabase,
    entityType: "workspace_settings",
    entityId: userId,
    action: "workspace_logo_updated",
    details: { file_name: safeName },
  });

  return {
    workspace_name: updated.workspace_name,
    workspace_subtitle: updated.workspace_subtitle,
    tagline: updated.tagline,
    team_hub_label: updated.team_hub_label,
    logo_url: updated.logo_url,
    allow_cross_team_task_visibility: Boolean(
      currentRow?.allow_cross_team_task_visibility
    ),
  };
}

export async function removeWorkspaceLogo(): Promise<WorkspaceBranding> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: currentRow, error: lookupError } = await supabase
    .from("workspace_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (lookupError) {
    if (isMissingRelationError(lookupError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel workspace_settings belum tersedia. Jalankan migrasi SQL 0016 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(lookupError);
  }

  if (currentRow?.logo_path) {
    await supabase.storage
      .from(WORKSPACE_BRANDING_BUCKET)
      .remove([currentRow.logo_path])
      .catch(() => undefined);
  }

  const { data: updated, error: updateError } = await supabase
    .from("workspace_settings")
    .upsert(
      {
        id: "default",
        workspace_name:
          currentRow?.workspace_name ?? DEFAULT_WORKSPACE_BRANDING.workspace_name,
        workspace_subtitle:
          currentRow?.workspace_subtitle ??
          DEFAULT_WORKSPACE_BRANDING.workspace_subtitle,
        tagline: currentRow?.tagline ?? DEFAULT_WORKSPACE_BRANDING.tagline,
        team_hub_label:
          currentRow?.team_hub_label ?? DEFAULT_WORKSPACE_BRANDING.team_hub_label,
        logo_url: null,
        logo_path: null,
        updated_by: userId,
      },
      { onConflict: "id" }
    )
    .select(
      "workspace_name, workspace_subtitle, tagline, team_hub_label, logo_url"
    )
    .single();

  if (updateError || !updated) {
    throw updateError
      ? mapPostgresError(updateError)
      : new AppError("DATABASE_ERROR", "Gagal menghapus logo workspace.", 500);
  }

  await recordActivityLog({
    supabase,
    entityType: "workspace_settings",
    entityId: userId,
    action: "workspace_logo_removed",
    details: {},
  });

  return {
    workspace_name: updated.workspace_name,
    workspace_subtitle: updated.workspace_subtitle,
    tagline: updated.tagline,
    team_hub_label: updated.team_hub_label,
    logo_url: updated.logo_url,
    allow_cross_team_task_visibility: Boolean(
      currentRow?.allow_cross_team_task_visibility
    ),
  };
}
