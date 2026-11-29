export {
  WORKSPACE_BRANDING_BUCKET,
  MAX_LOGO_BYTES,
  ALLOWED_LOGO_MIME_TYPES,
  ALLOWED_LOGO_ACCEPT_ATTR,
  DEFAULT_WORKSPACE_BRANDING,
  updateWorkspaceSettingsSchema,
  updateWorkspaceVisibilitySchema,
  isAllowedLogoMimeType,
  getWorkspaceMonogram,
  type WorkspaceBranding,
  type UpdateWorkspaceSettingsInput,
  type UpdateWorkspaceVisibilityInput,
} from "./schemas/workspace-settings.schema";

export {
  getWorkspaceBrandingState,
  getWorkspaceBranding,
  updateWorkspaceBranding,
  uploadWorkspaceLogo,
  removeWorkspaceLogo,
  type WorkspaceBrandingState,
} from "./services/workspace-settings.service";
