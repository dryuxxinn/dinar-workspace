import { z } from "zod";
import { paginationQuerySchema } from "@/lib/validations/common";

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  is_read: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

export const updateNotificationPreferencesSchema = z.object({
  email_enabled: z.boolean(),
  email_on_assigned: z.boolean(),
  email_on_qc: z.boolean(),
  email_on_deadline: z.boolean(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
