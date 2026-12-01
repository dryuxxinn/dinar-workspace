import {
  assertCanWriteWorkspace,
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { buildPagination, uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import { isMissingRelationError } from "@/features/tasks/schemas/collaboration.schema";
import {
  createWorkspaceAssetSchema,
  listWorkspaceAssetsQuerySchema,
  normalizeAssetLinks,
  updateWorkspaceAssetSchema,
  type AssetLinkItem,
} from "@/features/assets/schemas/asset.schema";
import type {
  Json,
  ProfileRow,
  ProjectRow,
  WorkspaceAssetRow,
} from "@/types/database.types";

export interface WorkspaceAssetItem
  extends Omit<WorkspaceAssetRow, "links"> {
  links: AssetLinkItem[];
  project: Pick<ProjectRow, "id" | "name"> | null;
  creator: Pick<ProfileRow, "id" | "full_name" | "role" | "avatar_url"> | null;
}

const ASSET_SELECT =
  "*, project:projects!workspace_assets_project_id_fkey(id, name), creator:profiles!workspace_assets_created_by_fkey(id, full_name, role, avatar_url)";

function isMissingLinksColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: string; message?: string };
  return (
    candidate.code === "42703" ||
    candidate.code === "PGRST204" ||
    Boolean(candidate.message?.toLowerCase().includes("links"))
  );
}

function hydrateWorkspaceAsset(row: Record<string, unknown>): WorkspaceAssetItem {
  const driveUrl = typeof row.drive_url === "string" ? row.drive_url : "";
  const normalizedLinks = normalizeAssetLinks(row.links, driveUrl);
  return {
    ...(row as unknown as Omit<WorkspaceAssetItem, "links">),
    links: normalizedLinks,
  };
}

export async function listWorkspaceAssets(
  rawQuery: Record<string, string | undefined> = {}
): Promise<{
  data: WorkspaceAssetItem[];
  pagination: ReturnType<typeof buildPagination>;
  migrationPending: boolean;
}> {
  const query = listWorkspaceAssetsQuerySchema.parse(rawQuery);
  const { supabase } = await requireAuthenticatedContext();

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("workspace_assets")
    .select(ASSET_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (query.category) {
    builder = builder.eq("category", query.category);
  }
  if (query.project_id === "general") {
    builder = builder.is("project_id", null);
  } else if (query.project_id) {
    builder = builder.eq("project_id", query.project_id);
  }
  if (query.search) {
    builder = builder.ilike("title", `%${query.search}%`);
  }

  const { data, count, error } = await builder;
  if (error) {
    if (isMissingRelationError(error)) {
      return {
        data: [],
        pagination: buildPagination(query.page, query.limit, 0),
        migrationPending: true,
      };
    }
    throw mapPostgresError(error);
  }

  return {
    data: (data ?? []).map((row) =>
      hydrateWorkspaceAsset(row as unknown as Record<string, unknown>)
    ),
    pagination: buildPagination(query.page, query.limit, count ?? 0),
    migrationPending: false,
  };
}

export async function createWorkspaceAsset(
  rawInput: unknown
): Promise<WorkspaceAssetItem> {
  const input = createWorkspaceAssetSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const insertRes = await supabase
    .from("workspace_assets")
    .insert({
      title: input.title,
      category: input.category,
      drive_url: input.drive_url,
      links: input.links as unknown as Json,
      description: input.description ?? null,
      project_id: input.project_id ?? null,
      created_by: userId,
    })
    .select(ASSET_SELECT)
    .single();

  let data = insertRes.data;
  let error = insertRes.error;

  // Backward-compatible fallback if migration 0022 (links column) has not run yet
  if (error && isMissingLinksColumnError(error)) {
    if (input.links.length > 1) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Kolom multi-link asset belum aktif. Jalankan migrasi SQL 0022 di Supabase terlebih dahulu.",
        503
      );
    }
    const fallbackRes = await supabase
      .from("workspace_assets")
      .insert({
        title: input.title,
        category: input.category,
        drive_url: input.drive_url,
        description: input.description ?? null,
        project_id: input.project_id ?? null,
        created_by: userId,
      })
      .select(ASSET_SELECT)
      .single();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error) {
    if (isMissingRelationError(error)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel workspace_assets belum tersedia. Jalankan migrasi SQL 0021 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(error);
  }

  if (!data) {
    throw new AppError("DATABASE_ERROR", "Gagal menambahkan asset.", 500);
  }

  await recordActivityLog({
    supabase,
    entityType: "asset",
    entityId: data.id,
    action: "asset_created",
    details: {
      title: data.title,
      category: data.category,
      project_id: data.project_id,
      link_count: input.links.length,
    },
  });

  return hydrateWorkspaceAsset(data as unknown as Record<string, unknown>);
}

export async function updateWorkspaceAsset(
  assetId: string,
  rawInput: unknown
): Promise<WorkspaceAssetItem> {
  const id = uuidSchema.parse(assetId);
  const input = updateWorkspaceAssetSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const { data: existing, error: lookupError } = await supabase
    .from("workspace_assets")
    .select("id, created_by")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    if (isMissingRelationError(lookupError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel workspace_assets belum tersedia. Jalankan migrasi SQL 0021 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(lookupError);
  }

  if (!existing) {
    throw new AppError("NOT_FOUND", "Asset tidak ditemukan.", 404);
  }

  if (!isHeadOfMediaRole(profile.role) && existing.created_by !== userId) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya pembuat asset atau Head of Media yang dapat mengubah data asset ini.",
      403
    );
  }

  const updatePayload = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.drive_url !== undefined ? { drive_url: input.drive_url } : {}),
    ...(input.links !== undefined
      ? { links: input.links as unknown as Json }
      : {}),
    ...(input.description !== undefined
      ? { description: input.description }
      : {}),
    ...(input.project_id !== undefined ? { project_id: input.project_id } : {}),
  };

  const updateRes = await supabase
    .from("workspace_assets")
    .update(updatePayload)
    .eq("id", id)
    .select(ASSET_SELECT)
    .single();

  let data = updateRes.data;
  let error = updateRes.error;

  if (error && isMissingLinksColumnError(error)) {
    if (input.links && input.links.length > 1) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Kolom multi-link asset belum aktif. Jalankan migrasi SQL 0022 di Supabase terlebih dahulu.",
        503
      );
    }
    const legacyPayload = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.drive_url !== undefined ? { drive_url: input.drive_url } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.project_id !== undefined
        ? { project_id: input.project_id }
        : {}),
    };
    const fallbackRes = await supabase
      .from("workspace_assets")
      .update(legacyPayload)
      .eq("id", id)
      .select(ASSET_SELECT)
      .single();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Update asset failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "asset",
    entityId: id,
    action: "asset_updated",
    details: {
      title: data.title,
      category: data.category,
      ...(input.links ? { link_count: input.links.length } : {}),
    },
  });

  return hydrateWorkspaceAsset(data as unknown as Record<string, unknown>);
}

export async function deleteWorkspaceAsset(assetId: string): Promise<void> {
  const id = uuidSchema.parse(assetId);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const { data: existing, error: lookupError } = await supabase
    .from("workspace_assets")
    .select("id, title, created_by")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    if (isMissingRelationError(lookupError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel workspace_assets belum tersedia. Jalankan migrasi SQL 0021 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(lookupError);
  }

  if (!existing) {
    throw new AppError("NOT_FOUND", "Asset tidak ditemukan.", 404);
  }

  if (!isHeadOfMediaRole(profile.role) && existing.created_by !== userId) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya pembuat asset atau Head of Media yang dapat menghapus asset ini.",
      403
    );
  }

  const { error } = await supabase
    .from("workspace_assets")
    .delete()
    .eq("id", id);

  if (error) {
    throw mapPostgresError(error);
  }

  await recordActivityLog({
    supabase,
    entityType: "asset",
    entityId: id,
    action: "asset_deleted",
    details: { title: existing.title },
  });
}
