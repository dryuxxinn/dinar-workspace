import { z } from "zod";
import {
  RESOURCE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/lib/constants/workspace";
import {
  httpUrlSchema,
  paginationQuerySchema,
  uuidSchema,
} from "@/lib/validations/common";

export const createTaskSchema = z
  .object({
    project_id: uuidSchema.nullable().optional(),
    custom_project_label: z
      .string()
      .trim()
      .max(150, "Asal request / keterangan proyek maksimal 150 karakter.")
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    title: z.string().trim().min(3, "Judul tugas minimal 3 karakter.").max(200),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: z.enum(TASK_PRIORITIES).default("medium"),
    start_date: z.string().date("Format tanggal mulai harus YYYY-MM-DD.").nullable().optional(),
    due_date: z.string().datetime({ offset: true }).nullable().optional(),
    publish_at: z.string().datetime({ offset: true }).nullable().optional(),
    assignee_ids: z.array(uuidSchema).optional(),
    primary_assignee_id: uuidSchema.nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.primary_assignee_id) {
        return Boolean(
          data.assignee_ids && data.assignee_ids.includes(data.primary_assignee_id)
        );
      }
      return true;
    },
    {
      message: "PIC utama harus termasuk di dalam daftar assignee_ids.",
      path: ["primary_assignee_id"],
    }
  )
  .refine(
    (data) => {
      if (data.start_date && data.due_date) {
        return data.due_date.slice(0, 10) >= data.start_date;
      }
      return true;
    },
    {
      message: "Deadline tidak boleh lebih awal dari tanggal mulai.",
      path: ["due_date"],
    }
  );

// Note: Workflow status MUST NOT be updated through general PATCH; use dedicated action endpoints.
export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(3, "Judul tugas minimal 3 karakter.").max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    start_date: z.string().date().nullable().optional(),
    due_date: z.string().datetime({ offset: true }).nullable().optional(),
    publish_at: z.string().datetime({ offset: true }).nullable().optional(),
    custom_project_label: z
      .string()
      .trim()
      .max(150, "Asal request / keterangan proyek maksimal 150 karakter.")
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
  })
  .strict("Perubahan status workflow tidak diizinkan melalui PATCH umum.");

export const listTasksQuerySchema = paginationQuerySchema.extend({
  project_id: z.union([uuidSchema, z.literal("request")]).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignee_id: uuidSchema.optional(),
  due_date_from: z.string().date().optional(),
  due_date_to: z.string().date().optional(),
  search: z.string().trim().max(150).optional(),
});

export const assignMembersSchema = z
  .object({
    user_ids: z.array(uuidSchema).min(1, "Pilih minimal satu anggota tim."),
    primary_assignee_id: uuidSchema.nullable().optional(),
  })
  .refine(
    (data) =>
      !data.primary_assignee_id ||
      data.user_ids.includes(data.primary_assignee_id),
    {
      message: "primary_assignee_id harus ada di dalam user_ids.",
      path: ["primary_assignee_id"],
    }
  );

export const setPrimaryAssigneeSchema = z.object({
  is_primary: z.literal(true),
});

export const addResourceSchema = z.object({
  name: z.string().trim().min(2, "Nama resource minimal 2 karakter.").max(200),
  url: httpUrlSchema,
  resource_type: z.enum(RESOURCE_TYPES).default("google_drive"),
});

export const updateResourceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama resource minimal 2 karakter.")
      .max(200)
      .optional(),
    url: httpUrlSchema.optional(),
    resource_type: z.enum(RESOURCE_TYPES).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.url !== undefined ||
      data.resource_type !== undefined,
    {
      message: "Minimal satu kolom tautan harus diubah.",
    }
  );

export const createChecklistSchema = z.object({
  title: z.string().trim().min(2, "Judul checklist minimal 2 karakter.").max(200),
  position: z.number().int().min(0).default(0),
});

export const updateChecklistSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  is_completed: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
export type AssignMembersInput = z.infer<typeof assignMembersSchema>;
export type AddResourceInput = z.infer<typeof addResourceSchema>;
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;
export type CreateChecklistInput = z.infer<typeof createChecklistSchema>;
export type UpdateChecklistInput = z.infer<typeof updateChecklistSchema>;
