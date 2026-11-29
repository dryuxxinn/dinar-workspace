import { randomUUID } from "node:crypto";
import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { recordActivityLog } from "@/features/activity-logs";
import { sanitizeStorageFilename } from "@/features/tasks/schemas/collaboration.schema";
import {
  extractOwnedAvatarPath,
  isAllowedAvatarMimeType,
  matchesAvatarImageSignature,
  MAX_AVATAR_BYTES,
  PROFILE_AVATARS_BUCKET,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/features/auth/schemas/auth.schema";
import type { ProfileRow } from "@/types/database.types";

export async function getCurrentProfile(): Promise<ProfileRow> {
  const { profile } = await requireAuthenticatedContext();
  return profile;
}

export async function updateCurrentProfile(
  rawInput: unknown
): Promise<ProfileRow> {
  const input: UpdateProfileInput = updateProfileSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  const patch: Partial<Pick<ProfileRow, "full_name" | "avatar_url">> = {};
  if (input.full_name !== undefined) patch.full_name = input.full_name;
  if (input.avatar_url !== undefined) patch.avatar_url = input.avatar_url;

  if (Object.keys(patch).length === 0) {
    return profile;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Update profile failed" });
  }

  return data;
}

export async function uploadCurrentProfileAvatar(file: File): Promise<ProfileRow> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  if (!file || typeof file.arrayBuffer !== "function" || file.size <= 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      "File foto profil tidak valid atau kosong.",
      422
    );
  }

  if (file.size > MAX_AVATAR_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Ukuran file foto profil melebihi batas maksimal 2 MB.",
      422
    );
  }

  const mimeType = (file.type || "").toLowerCase();
  if (!isAllowedAvatarMimeType(mimeType)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Format foto profil harus berupa gambar PNG, JPG, atau WEBP.",
      422
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (!matchesAvatarImageSignature(bytes, mimeType)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Isi file tidak sesuai dengan format gambar PNG, JPG, atau WEBP yang valid.",
      422
    );
  }

  const safeName = sanitizeStorageFilename(file.name);
  const objectPath = `${userId}/${randomUUID()}-${safeName}`;
  const buffer = Buffer.from(arrayBuffer);

  const { error: uploadError } = await supabase.storage
    .from(PROFILE_AVATARS_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
      cacheControl: "3600",
    });

  if (uploadError) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Gagal mengunggah foto profil ke bucket 'profile-avatars'. Pastikan migrasi SQL 0018 sudah dijalankan di Supabase.",
      503
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(PROFILE_AVATARS_BUCKET).getPublicUrl(objectPath);

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl })
    .eq("id", userId)
    .select("*")
    .single();

  if (updateError || !updated) {
    await supabase.storage
      .from(PROFILE_AVATARS_BUCKET)
      .remove([objectPath])
      .catch(() => undefined);
    throw updateError
      ? mapPostgresError(updateError)
      : new AppError("DATABASE_ERROR", "Gagal menyimpan URL foto profil.", 500);
  }

  const previousPath = extractOwnedAvatarPath(profile.avatar_url, userId);
  if (previousPath && previousPath !== objectPath) {
    await supabase.storage
      .from(PROFILE_AVATARS_BUCKET)
      .remove([previousPath])
      .catch(() => undefined);
  }

  await recordActivityLog({
    supabase,
    entityType: "profile",
    entityId: userId,
    action: "profile_avatar_updated",
    details: { file_name: safeName },
  });

  return updated;
}

export async function removeCurrentProfileAvatar(): Promise<ProfileRow> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  const previousPath = extractOwnedAvatarPath(profile.avatar_url, userId);

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", userId)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw updateError
      ? mapPostgresError(updateError)
      : new AppError("DATABASE_ERROR", "Gagal menghapus foto profil.", 500);
  }

  if (previousPath) {
    await supabase.storage
      .from(PROFILE_AVATARS_BUCKET)
      .remove([previousPath])
      .catch(() => undefined);
  }

  await recordActivityLog({
    supabase,
    entityType: "profile",
    entityId: userId,
    action: "profile_avatar_removed",
    details: {},
  });

  return updated;
}
