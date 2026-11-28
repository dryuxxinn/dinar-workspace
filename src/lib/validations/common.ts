import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/lib/constants/workspace";

export const uuidSchema = z.string().uuid("ID harus berupa UUID yang valid.");

export const httpUrlSchema = z
  .string()
  .trim()
  .url("Tautan harus berupa URL yang valid.")
  .refine(
    (value) => value.startsWith("https://") || value.startsWith("http://"),
    "Tautan harus diawali http:// atau https://."
  );

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});

export function buildPagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    total_pages: Math.max(1, Math.ceil(total / limit)),
  };
}
