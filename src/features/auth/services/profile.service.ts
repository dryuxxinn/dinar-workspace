import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { mapPostgresError } from "@/lib/errors/app-error";
import {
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
