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

export const createWorkspaceAssetSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Nama asset minimal 2 karakter.")
    .max(200, "Nama asset maksimal 200 karakter."),
  category: z.enum(ASSET_CATEGORIES).default("Umum"),
  drive_url: httpUrlSchema,
  description: z
    .string()
    .trim()
    .max(2000, "Catatan asset maksimal 2000 karakter.")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  project_id: uuidSchema.nullable().optional(),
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
      data.description !== undefined ||
      data.project_id !== undefined,
    {
      message: "Minimal satu perubahan data asset harus disertakan.",
    }
  );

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
