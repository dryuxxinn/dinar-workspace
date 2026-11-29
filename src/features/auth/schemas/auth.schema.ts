import { z } from "zod";
import { httpUrlSchema } from "@/lib/validations/common";

export const PROFILE_AVATARS_BUCKET = "profile-avatars";
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const ALLOWED_AVATAR_ACCEPT_ATTR =
  "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";

export function isAllowedAvatarMimeType(mimeType: string): boolean {
  return (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(
    mimeType.toLowerCase()
  );
}

/**
 * Validates leading binary signature (magic bytes) to prevent MIME-spoofed uploads.
 */
export function matchesAvatarImageSignature(
  bytes: Uint8Array,
  mimeType: string
): boolean {
  const normalized = mimeType.toLowerCase();

  if (normalized === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (normalized === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (normalized === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

/**
 * Extracts a Supabase Storage object path from a public profile-avatars URL
 * only when the object belongs to the specified user's own folder (`<userId>/...`).
 */
export function extractOwnedAvatarPath(
  avatarUrl: string | null | undefined,
  userId: string
): string | null {
  if (!avatarUrl || !userId) return null;

  try {
    const parsed = new URL(avatarUrl);
    const marker = `/storage/v1/object/public/${PROFILE_AVATARS_BUCKET}/`;
    const markerIndex = parsed.pathname.indexOf(marker);
    if (markerIndex === -1) return null;

    const rawPath = decodeURIComponent(
      parsed.pathname.slice(markerIndex + marker.length)
    );
    if (
      !rawPath ||
      rawPath.includes("..") ||
      rawPath.includes("\\") ||
      rawPath.startsWith("/")
    ) {
      return null;
    }

    const expectedPrefix = `${userId}/`;
    if (!rawPath.startsWith(expectedPrefix)) {
      return null;
    }

    return rawPath;
  } catch {
    return null;
  }
}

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
