import { randomUUID } from "node:crypto";
import {
  assertCanWriteWorkspace,
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  notifyUsersByEmailIfEnabled,
  scheduleEmailDispatch,
} from "@/lib/notifications/email-notifier";
import { uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import {
  createTaskCommentSchema,
  isAllowedUploadMimeType,
  isMissingRelationError,
  MAX_UPLOAD_BYTES,
  sanitizeStorageFilename,
  TASK_ASSETS_BUCKET,
} from "@/features/tasks/schemas/collaboration.schema";
import type {
  ProfileRow,
  StorageFileRow,
  TaskCommentRow,
} from "@/types/database.types";

export interface TaskCommentWithAuthor extends TaskCommentRow {
  author: Pick<ProfileRow, "id" | "full_name" | "role" | "avatar_url"> | null;
}

export interface StorageFileWithUploader extends StorageFileRow {
  uploader: Pick<ProfileRow, "id" | "full_name"> | null;
}

export async function getTaskComments(taskId: string): Promise<{
  comments: TaskCommentWithAuthor[];
  migrationPending: boolean;
}> {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_comments")
    .select(
      "*, author:profiles!task_comments_user_id_fkey(id, full_name, role, avatar_url)"
    )
    .eq("task_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingRelationError(error)) {
      return { comments: [], migrationPending: true };
    }
    throw mapPostgresError(error);
  }

  return {
    comments: (data ?? []) as unknown as TaskCommentWithAuthor[],
    migrationPending: false,
  };
}

export async function addTaskComment(
  taskId: string,
  rawInput: unknown
): Promise<TaskCommentWithAuthor> {
  const id = uuidSchema.parse(taskId);
  const input = createTaskCommentSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select("id, title, task_assignments(user_id)")
    .eq("id", id)
    .is("archived_at", null)
    .single();

  if (taskError || !task) {
    throw new AppError("NOT_FOUND", "Tugas tidak ditemukan atau di luar akses Anda.", 404);
  }

  const { data: inserted, error: insertError } = await supabase
    .from("task_comments")
    .insert({
      task_id: id,
      user_id: userId,
      body: input.body,
    })
    .select(
      "*, author:profiles!task_comments_user_id_fkey(id, full_name, role, avatar_url)"
    )
    .single();

  if (insertError) {
    if (isMissingRelationError(insertError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel komentar belum tersedia. Jalankan migrasi SQL 0015 terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(insertError);
  }

  if (!inserted) {
    throw new AppError("DATABASE_ERROR", "Gagal menyimpan komentar tugas.", 500);
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "comment_added",
    details: {
      title: task.title,
      comment_id: inserted.id,
    },
  });

  // Notify other task participants (non-blocking if admin key is unavailable)
  try {
    const admin = createAdminSupabaseClient();
    const recipientIds = new Set<string>();

    const assignments = (task.task_assignments ?? []) as Array<{ user_id: string }>;
    for (const assignment of assignments) {
      if (assignment.user_id !== userId) {
        recipientIds.add(assignment.user_id);
      }
    }

    if (!isHeadOfMediaRole(profile.role)) {
      const { data: heads } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "head_of_media")
        .eq("is_active", true);
      for (const head of heads ?? []) {
        if (head.id !== userId) recipientIds.add(head.id);
      }
    }

    if (recipientIds.size > 0) {
      const preview =
        input.body.length > 140 ? `${input.body.slice(0, 140)}...` : input.body;
      const rows = Array.from(recipientIds).map((recipientId) => ({
        user_id: recipientId,
        title: `Komentar baru pada "${task.title}"`,
        message: `${profile.full_name}: ${preview}`,
        type: "task_comment",
        reference_type: "task",
        reference_id: id,
      }));

      await admin.from("notifications").insert(rows);

      const recipients = Array.from(recipientIds);
      scheduleEmailDispatch(async () => {
        await notifyUsersByEmailIfEnabled({
          supabaseAdmin: createAdminSupabaseClient(),
          userIds: recipients,
          excludeUserId: userId,
          category: "qc",
          subject: `[DinarKR] Komentar baru pada tugas: ${task.title}`,
          title: `Komentar baru pada "${task.title}"`,
          text: `${profile.full_name} menambahkan komentar:\n\n"${preview}"`,
          actionPath: `/tasks/${id}`,
          ctaLabel: "Balas Komentar",
        });
      });
    }
  } catch {
    // Non-fatal: comment is already persisted safely.
  }

  return inserted as unknown as TaskCommentWithAuthor;
}

export async function deleteTaskComment(
  taskId: string,
  commentId: string
): Promise<void> {
  const tId = uuidSchema.parse(taskId);
  const cId = uuidSchema.parse(commentId);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  let builder = supabase
    .from("task_comments")
    .delete()
    .eq("id", cId)
    .eq("task_id", tId);

  if (!isHeadOfMediaRole(profile.role)) {
    builder = builder.eq("user_id", userId);
  }

  const { error } = await builder;
  if (error) {
    if (isMissingRelationError(error)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel komentar belum tersedia. Jalankan migrasi SQL 0015 terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(error);
  }
}

export async function getTaskFiles(taskId: string): Promise<{
  files: StorageFileWithUploader[];
  migrationPending: boolean;
}> {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("storage_files")
    .select("*, uploader:profiles!storage_files_uploaded_by_fkey(id, full_name)")
    .eq("task_id", id)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingRelationError(error)) {
      return { files: [], migrationPending: true };
    }
    throw mapPostgresError(error);
  }

  return {
    files: (data ?? []) as unknown as StorageFileWithUploader[],
    migrationPending: false,
  };
}

export async function uploadTaskFile(
  taskId: string,
  file: File
): Promise<StorageFileWithUploader> {
  const id = uuidSchema.parse(taskId);
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  if (!file || typeof file.arrayBuffer !== "function") {
    throw new AppError("VALIDATION_ERROR", "File unggahan tidak ditemukan.", 422);
  }

  if (file.size <= 0) {
    throw new AppError("VALIDATION_ERROR", "File kosong tidak dapat diunggah.", 422);
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Ukuran file melebihi batas maksimal 10 MB. Untuk aset video besar, gunakan tautan Google Drive.",
      422
    );
  }

  const mimeType = file.type || "application/octet-stream";
  if (!isAllowedUploadMimeType(mimeType)) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Tipe file "${mimeType}" tidak diizinkan. Unggah gambar, PDF, dokumen Office, audio/video ringan, atau arsip ZIP.`,
      422
    );
  }

  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select("id, title, task_assignments(user_id)")
    .eq("id", id)
    .is("archived_at", null)
    .single();

  if (taskError || !task) {
    throw new AppError("NOT_FOUND", "Tugas tidak ditemukan atau di luar akses Anda.", 404);
  }

  const safeName = sanitizeStorageFilename(file.name);
  const objectPath = `${id}/${randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(TASK_ASSETS_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    const msg = uploadError.message?.toLowerCase() ?? "";
    if (msg.includes("bucket") && msg.includes("not found")) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Bucket Storage 'task-assets' belum tersedia. Jalankan migrasi SQL 0015 di Supabase.",
        503
      );
    }
    throw new AppError(
      "DATABASE_ERROR",
      "Gagal mengunggah file ke Supabase Storage. Pastikan migrasi 0015 dan izin bucket sudah aktif.",
      500
    );
  }

  const { data: created, error: insertError } = await supabase
    .from("storage_files")
    .insert({
      task_id: id,
      bucket_id: TASK_ASSETS_BUCKET,
      file_path: objectPath,
      file_name: safeName,
      mime_type: mimeType,
      size_bytes: file.size,
      uploaded_by: userId,
    })
    .select("*, uploader:profiles!storage_files_uploaded_by_fkey(id, full_name)")
    .single();

  if (insertError || !created) {
    await supabase.storage.from(TASK_ASSETS_BUCKET).remove([objectPath]).catch(() => undefined);
    if (isMissingRelationError(insertError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel storage_files belum tersedia. Jalankan migrasi SQL 0015 terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(insertError ?? { message: "Insert storage_files failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "file_uploaded",
    details: {
      title: task.title,
      file_name: created.file_name,
      size_bytes: created.size_bytes,
    },
  });

  try {
    const admin = createAdminSupabaseClient();
    const recipientIds = new Set<string>();
    const assignments = (task.task_assignments ?? []) as Array<{ user_id: string }>;
    for (const assignment of assignments) {
      if (assignment.user_id !== userId) {
        recipientIds.add(assignment.user_id);
      }
    }

    if (!isHeadOfMediaRole(profile.role)) {
      const { data: heads } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "head_of_media")
        .eq("is_active", true);
      for (const head of heads ?? []) {
        if (head.id !== userId) recipientIds.add(head.id);
      }
    }

    if (recipientIds.size > 0) {
      const recipients = Array.from(recipientIds);
      await admin.from("notifications").insert(
        recipients.map((recipientId) => ({
          user_id: recipientId,
          title: `File baru diunggah pada "${task.title}"`,
          message: `${profile.full_name} mengunggah file "${created.file_name}".`,
          type: "file_uploaded",
          reference_type: "task",
          reference_id: id,
        }))
      );

      scheduleEmailDispatch(async () => {
        await notifyUsersByEmailIfEnabled({
          supabaseAdmin: createAdminSupabaseClient(),
          userIds: recipients,
          excludeUserId: userId,
          category: "qc",
          subject: `[DinarKR] File baru diunggah: ${task.title}`,
          title: `File baru pada "${task.title}"`,
          text: `${profile.full_name} mengunggah lampiran "${created.file_name}" pada tugas "${task.title}".`,
          actionPath: `/tasks/${id}`,
          ctaLabel: "Lihat Lampiran Tugas",
        });
      });
    }
  } catch {
    // Non-fatal: file upload already succeeded.
  }

  return created as unknown as StorageFileWithUploader;
}

export async function createTaskFileDownloadUrl(
  taskId: string,
  fileId: string
): Promise<{ url: string; file_name: string; expires_in: number }> {
  const tId = uuidSchema.parse(taskId);
  const fId = uuidSchema.parse(fileId);
  const { supabase } = await requireAuthenticatedContext();

  const { data: fileRow, error: lookupError } = await supabase
    .from("storage_files")
    .select("*")
    .eq("id", fId)
    .eq("task_id", tId)
    .single();

  if (lookupError) {
    if (isMissingRelationError(lookupError)) {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel storage_files belum tersedia. Jalankan migrasi SQL 0015 terlebih dahulu.",
        503
      );
    }
    throw new AppError("NOT_FOUND", "File tidak ditemukan atau di luar akses Anda.", 404);
  }

  if (!fileRow) {
    throw new AppError("NOT_FOUND", "File tidak ditemukan.", 404);
  }

  const expiresIn = 300;
  const { data: signed, error: signError } = await supabase.storage
    .from(fileRow.bucket_id)
    .createSignedUrl(fileRow.file_path, expiresIn, {
      download: fileRow.file_name,
    });

  if (signError || !signed?.signedUrl) {
    throw new AppError(
      "DATABASE_ERROR",
      "Gagal membuat tautan unduhan aman untuk file ini.",
      500
    );
  }

  return {
    url: signed.signedUrl,
    file_name: fileRow.file_name,
    expires_in: expiresIn,
  };
}

export async function deleteTaskFile(
  taskId: string,
  fileId: string
): Promise<void> {
  const tId = uuidSchema.parse(taskId);
  const fId = uuidSchema.parse(fileId);
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  const { data: fileRow, error: lookupError } = await supabase
    .from("storage_files")
    .select("*")
    .eq("id", fId)
    .eq("task_id", tId)
    .single();

  if (lookupError || !fileRow) {
    throw new AppError("NOT_FOUND", "File tidak ditemukan atau di luar akses Anda.", 404);
  }

  if (!isHeadOfMediaRole(profile.role) && fileRow.uploaded_by !== userId) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya pengunggah file atau Head of Media yang dapat menghapus file ini.",
      403
    );
  }

  await supabase.storage
    .from(fileRow.bucket_id)
    .remove([fileRow.file_path])
    .catch(() => undefined);

  const { error: deleteError } = await supabase
    .from("storage_files")
    .delete()
    .eq("id", fId)
    .eq("task_id", tId);

  if (deleteError) throw mapPostgresError(deleteError);

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: tId,
    action: "file_deleted",
    details: {
      file_name: fileRow.file_name,
    },
  });
}
