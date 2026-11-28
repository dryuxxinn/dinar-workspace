import { z } from "zod";
import { PROJECT_STATUSES } from "@/lib/constants/workspace";
import { paginationQuerySchema } from "@/lib/validations/common";

const projectBaseSchema = z.object({
  name: z.string().trim().min(3, "Nama proyek minimal 3 karakter.").max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  start_date: z.string().date("Format tanggal mulai harus YYYY-MM-DD.").nullable().optional(),
  end_date: z.string().date("Format tanggal selesai harus YYYY-MM-DD.").nullable().optional(),
});

export const createProjectSchema = projectBaseSchema.refine(
  (data) => {
    if (data.start_date && data.end_date) {
      return data.end_date >= data.start_date;
    }
    return true;
  },
  {
    message: "Tanggal target selesai tidak boleh lebih awal dari tanggal mulai.",
    path: ["end_date"],
  }
);

export const updateProjectSchema = projectBaseSchema.partial().refine(
  (data) => {
    if (data.start_date && data.end_date) {
      return data.end_date >= data.start_date;
    }
    return true;
  },
  {
    message: "Tanggal target selesai tidak boleh lebih awal dari tanggal mulai.",
    path: ["end_date"],
  }
);

export const listProjectsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(150).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
