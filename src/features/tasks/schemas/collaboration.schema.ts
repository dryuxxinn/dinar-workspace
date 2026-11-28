import { z } from "zod";

export const TASK_ASSETS_BUCKET = "task-assets";
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "video/mp4",
  "video/quicktime",
  "audio/mpeg",
  "application/zip",
  "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const ALLOWED_UPLOAD_ACCEPT_ATTR =
  ".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.mp4,.mov,.mp3,.zip,.docx,.xlsx,.pptx";

export const createTaskCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Komentar tidak boleh kosong.")
    .max(4000, "Komentar maksimal 4000 karakter."),
});

export type CreateTaskCommentInput = z.infer<typeof createTaskCommentSchema>;

export function sanitizeStorageFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);

  return cleaned.length > 0 ? cleaned : "file";
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isAllowedUploadMimeType(mimeType: string): boolean {
  return (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(
    mimeType.toLowerCase()
  );
}

export function isMissingRelationError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("schema cache") ||
    msg.includes("could not find the table")
  );
}
