import { z } from "zod";
import { paginationQuerySchema, uuidSchema } from "@/lib/validations/common";

export const listActivityLogsQuerySchema = paginationQuerySchema.extend({
  entity_type: z.string().trim().min(1).max(50).optional(),
  entity_id: uuidSchema.optional(),
  user_id: uuidSchema.optional(),
  date_from: z.string().date().optional(),
  date_to: z.string().date().optional(),
});

export type ListActivityLogsQuery = z.infer<typeof listActivityLogsQuerySchema>;
