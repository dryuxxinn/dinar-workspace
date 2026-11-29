export {
  PROFILE_AVATARS_BUCKET,
  MAX_AVATAR_BYTES,
  ALLOWED_AVATAR_MIME_TYPES,
  ALLOWED_AVATAR_ACCEPT_ATTR,
  isAllowedAvatarMimeType,
  matchesAvatarImageSignature,
  extractOwnedAvatarPath,
  loginSchema,
  updateProfileSchema,
  resetPasswordSchema,
  type LoginInput,
  type UpdateProfileInput,
  type ResetPasswordInput,
} from "./schemas/auth.schema";

export {
  getCurrentProfile,
  updateCurrentProfile,
  uploadCurrentProfileAvatar,
  removeCurrentProfileAvatar,
} from "./services/profile.service";
