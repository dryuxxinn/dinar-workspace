import { z } from "zod";
import { httpUrlSchema } from "@/lib/validations/common";

const workflowResourceItemSchema = z.object({
  name: z
    .string()
    .trim()
    .max(200, "Nama tautan maksimal 200 karakter.")
    .optional(),
  url: httpUrlSchema,
});

export const startProductionSchema = z
  .object({
    note: z.string().trim().max(1000).optional(),
  })
  .optional()
  .default({});

export const submitReviewSchema = z.object({
  note: z.string().trim().max(2000).optional(),
  resource_urls: z.array(httpUrlSchema).max(10).optional(),
  resource_items: z.array(workflowResourceItemSchema).max(10).optional(),
});

export const requestRevisionSchema = z.object({
  feedback: z
    .string()
    .trim()
    .min(3, "Feedback revisi wajib diisi minimal 3 karakter.")
    .max(5000),
});

export const resubmitRevisionSchema = z.object({
  note: z.string().trim().max(2000).optional(),
  resource_urls: z.array(httpUrlSchema).max(10).optional(),
  resource_items: z.array(workflowResourceItemSchema).max(10).optional(),
});

export const managementReviewSchema = z
  .object({
    feedback: z.string().trim().max(5000).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .optional()
  .default({});

export const approveTaskSchema = z.object({
  feedback: z.string().trim().max(5000).optional(),
});

export const readyToPublishSchema = z
  .object({
    note: z.string().trim().max(1000).optional(),
  })
  .optional()
  .default({});

export const completeTaskSchema = z.object({
  publication_url: httpUrlSchema.optional(),
  note: z.string().trim().max(2000).optional(),
});

export const cancelTaskSchema = z.object({
  note: z.string().trim().max(2000).optional(),
});

export const reopenTaskSchema = z
  .object({
    note: z.string().trim().max(2000).optional(),
  })
  .optional()
  .default({});
