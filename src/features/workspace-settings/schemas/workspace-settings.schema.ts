import { z } from "zod";

export const WORKSPACE_BRANDING_BUCKET = "workspace-branding";
export const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_LOGO_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
] as const;

export const ALLOWED_LOGO_ACCEPT_ATTR = ".png,.jpg,.jpeg,.webp,.svg";

export interface WorkspaceBranding {
  workspace_name: string;
  workspace_subtitle: string;
  tagline: string;
  team_hub_label: string;
  logo_url: string | null;
  allow_cross_team_task_visibility: boolean;
}

export const DEFAULT_WORKSPACE_BRANDING: WorkspaceBranding = {
  workspace_name: "DinarKR",
  workspace_subtitle: "Media Workspace",
  tagline: "One Heart Greater Impact",
  team_hub_label: "Media",
  logo_url: null,
  allow_cross_team_task_visibility: false,
};

export const updateWorkspaceSettingsSchema = z.object({
  workspace_name: z
    .string()
    .trim()
    .min(2, "Nama workspace minimal 2 karakter.")
    .max(120, "Nama workspace maksimal 120 karakter."),
  workspace_subtitle: z
    .string()
    .trim()
    .min(2, "Subjudul workspace minimal 2 karakter.")
    .max(120, "Subjudul workspace maksimal 120 karakter."),
  tagline: z
    .string()
    .trim()
    .min(2, "Tagline minimal 2 karakter.")
    .max(160, "Tagline maksimal 160 karakter."),
  team_hub_label: z
    .string()
    .trim()
    .min(2, "Label tim minimal 2 karakter.")
    .max(80, "Label tim maksimal 80 karakter."),
  allow_cross_team_task_visibility: z.boolean().optional(),
});

export const updateWorkspaceVisibilitySchema = z
  .object({
    allow_cross_team_task_visibility: z.boolean(),
  })
  .strict();

export type UpdateWorkspaceSettingsInput = z.infer<
  typeof updateWorkspaceSettingsSchema
>;
export type UpdateWorkspaceVisibilityInput = z.infer<
  typeof updateWorkspaceVisibilitySchema
>;

export function isAllowedLogoMimeType(mimeType: string): boolean {
  return (ALLOWED_LOGO_MIME_TYPES as readonly string[]).includes(
    mimeType.toLowerCase()
  );
}

export function getWorkspaceMonogram(workspaceName: string): string {
  const cleaned = workspaceName.trim();
  if (!cleaned) return "DK";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  const capitals = cleaned.replace(/[^A-Z]/g, "");
  if (capitals.length >= 2) {
    return capitals.slice(0, 2);
  }
  return cleaned.slice(0, 2).toUpperCase();
}
