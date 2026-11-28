import { z } from "zod";
import { httpUrlSchema } from "@/lib/validations/common";

export const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
});

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(150).optional(),
    avatar_url: httpUrlSchema.nullable().optional(),
  })
  .strict("Hanya nama lengkap dan avatar yang dapat diperbarui melalui profil.");

export const resetPasswordSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
