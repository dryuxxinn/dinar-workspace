import { z } from "zod";
import { USER_ROLES } from "@/lib/constants/workspace";

export const createTeamMemberSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid.")
    .max(160, "Email maksimal 160 karakter."),
  role: z.enum(USER_ROLES),
  password: z
    .string()
    .min(8, "Password awal minimal 8 karakter.")
    .max(128, "Password maksimal 128 karakter."),
});

export const updateTeamMemberSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter.")
      .max(120, "Nama lengkap maksimal 120 karakter.")
      .optional(),
    role: z.enum(USER_ROLES).optional(),
    is_active: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.full_name !== undefined ||
      data.role !== undefined ||
      data.is_active !== undefined,
    {
      message: "Minimal satu perubahan data anggota harus disertakan.",
    }
  );

export type CreateTeamMemberInput = z.infer<typeof createTeamMemberSchema>;
export type UpdateTeamMemberInput = z.infer<typeof updateTeamMemberSchema>;
