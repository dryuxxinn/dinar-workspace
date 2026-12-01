import { z } from "zod";
import {
  httpUrlSchema,
  paginationQuerySchema,
  uuidSchema,
} from "@/lib/validations/common";

export const ASSET_CATEGORIES = [
  "Brand & Logo",
  "Foto & Dokumentasi",
  "Video & Footage",
  "Desain & Template",
  "Hasil Final",
  "Dokumen & Brief",
  "Umum",
] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const MAX_ASSET_LINKS = 10;

export interface AssetLinkItem {
  label: string;
  url: string;
}

export const assetLinkInputSchema = z.object({
  label: z
    .string()
    .trim()
    .max(100, "Label tautan maksimal 100 karakter.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : "")),
  url: httpUrlSchema,
});

export function normalizeAssetLinks(
  rawLinks: unknown,
  fallbackDriveUrl?: string | null
): AssetLinkItem[] {
  const result: AssetLinkItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(rawLinks)) {
    for (const entry of rawLinks) {
      if (!entry || typeof entry !== "object") continue;
      const candidate = entry as { label?: unknown; url?: unknown };
      const url = typeof candidate.url === "string" ? candidate.url.trim() : "";
      if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
      seen.add(url);
      const rawLabel =
        typeof candidate.label === "string" ? candidate.label.trim() : "";
      result.push({
        label: rawLabel.slice(0, 100),
        url,
      });
      if (result.length >= MAX_ASSET_LINKS) break;
    }
  }

  if (
    result.length === 0 &&
    typeof fallbackDriveUrl === "string" &&
    /^https?:\/\//i.test(fallbackDriveUrl.trim())
  ) {
    result.push({
      label: "Link Drive",
      url: fallbackDriveUrl.trim(),
    });
  }

  return result.map((item, idx) => ({
    label:
      item.label.length > 0
        ? item.label
        : result.length > 1
          ? `Link ${idx + 1}`
          : "Link Drive",
    url: item.url,
  }));
}

export const createWorkspaceAssetSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Nama asset minimal 2 karakter.")
      .max(200, "Nama asset maksimal 200 karakter."),
    category: z.enum(ASSET_CATEGORIES).default("Umum"),
    drive_url: httpUrlSchema.optional(),
    links: z
      .array(assetLinkInputSchema)
      .max(MAX_ASSET_LINKS, `Maksimal ${MAX_ASSET_LINKS} link per asset.`)
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Catatan asset maksimal 2000 karakter.")
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    project_id: uuidSchema.nullable().optional(),
  })
  .refine(
    (data) => Boolean((data.links && data.links.length > 0) || data.drive_url),
    {
      message: "Minimal satu tautan Google Drive atau link valid wajib diisi.",
      path: ["links"],
    }
  )
  .transform((data) => {
    const resolvedLinks = normalizeAssetLinks(
      data.links && data.links.length > 0 ? data.links : null,
      data.drive_url
    );
    return {
      title: data.title,
      category: data.category,
      drive_url: resolvedLinks[0].url,
      links: resolvedLinks,
      description: data.description ?? null,
      project_id: data.project_id ?? null,
    };
  });

export const updateWorkspaceAssetSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Nama asset minimal 2 karakter.")
      .max(200, "Nama asset maksimal 200 karakter.")
      .optional(),
    category: z.enum(ASSET_CATEGORIES).optional(),
    drive_url: httpUrlSchema.optional(),
    links: z
      .array(assetLinkInputSchema)
      .min(1, "Minimal satu tautan valid wajib disertakan.")
      .max(MAX_ASSET_LINKS, `Maksimal ${MAX_ASSET_LINKS} link per asset.`)
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Catatan asset maksimal 2000 karakter.")
      .nullable()
      .optional()
      .transform((val) =>
        val === undefined ? undefined : val && val.length > 0 ? val : null
      ),
    project_id: uuidSchema.nullable().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.category !== undefined ||
      data.drive_url !== undefined ||
      data.links !== undefined ||
      data.description !== undefined ||
      data.project_id !== undefined,
    {
      message: "Minimal satu perubahan data asset harus disertakan.",
    }
  )
  .transform((data) => {
    let resolvedLinks: AssetLinkItem[] | undefined;
    let resolvedDriveUrl = data.drive_url;

    if (data.links !== undefined) {
      resolvedLinks = normalizeAssetLinks(data.links, data.drive_url);
      resolvedDriveUrl = resolvedLinks[0]?.url;
    } else if (data.drive_url !== undefined) {
      resolvedLinks = normalizeAssetLinks(null, data.drive_url);
      resolvedDriveUrl = data.drive_url;
    }

    return {
      title: data.title,
      category: data.category,
      drive_url: resolvedDriveUrl,
      links: resolvedLinks,
      description: data.description,
      project_id: data.project_id,
    };
  });

export const listWorkspaceAssetsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(150).optional(),
  category: z.enum(ASSET_CATEGORIES).optional(),
  project_id: z.union([uuidSchema, z.literal("general")]).optional(),
});

export type CreateWorkspaceAssetInput = z.infer<
  typeof createWorkspaceAssetSchema
>;
export type UpdateWorkspaceAssetInput = z.infer<
  typeof updateWorkspaceAssetSchema
>;
export type ListWorkspaceAssetsQuery = z.infer<
  typeof listWorkspaceAssetsQuerySchema
>;
