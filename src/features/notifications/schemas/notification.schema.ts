import { z } from "zod";
import { paginationQuerySchema } from "@/lib/validations/common";

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  is_read: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
