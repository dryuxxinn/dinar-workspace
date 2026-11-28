"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { formatDateTime } from "@/lib/utils/format";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ErrorBanner } from "@/components/ui/state-feedback";
import {
  ALLOWED_UPLOAD_ACCEPT_ATTR,
  formatFileSize,
  MAX_UPLOAD_BYTES,
} from "@/features/tasks/schemas/collaboration.schema";
import type {
  StorageFileWithUploader,
  TaskCommentWithAuthor,
} from "@/features/tasks";

interface TaskCollaborationPanelsProps {
  taskId: string;
  comments: TaskCommentWithAuthor[];
  files: StorageFileWithUploader[];
  migrationPending: boolean;
  currentUserId: string;
  isHeadOfMedia: boolean;
  onChanged: () => Promise<void>;
}

export function TaskCollaborationPanels({
  taskId,
  comments,
  files,
  migrationPending,
  currentUserId,
  isHeadOfMedia,
  onChanged,
}: TaskCollaborationPanelsProps) {
  const fileInputId = useId();
  const commentInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileSuccess, setFileSuccess] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  async function handleUploadFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFileError(null);
    setFileSuccess(null);

    if (!selectedFile) {
      setFileError("Pilih file terlebih dahulu sebelum mengunggah.");
      return;
    }

    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setFileError(
        "Ukuran file melebihi batas 10 MB. Gunakan tautan Google Drive untuk file video/raw berukuran besar."
      );
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`/api/tasks/${taskId}/files`, {
        method: "POST",
        body: formData,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFileError(json?.error?.message ?? "Gagal mengunggah file.");
        return;
      }

      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setFileSuccess("File berhasil diunggah ke penyimpanan privat tugas.");
      await onChanged();
    } catch {
      setFileError("Koneksi terputus saat mengunggah file.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownloadFile(fileId: string) {
    setFileError(null);
    setDownloadingFileId(fileId);
    try {
      const response = await fetch(`/api/tasks/${taskId}/files/${fileId}`);
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json?.data?.url) {
        setFileError(json?.error?.message ?? "Gagal membuat tautan unduhan.");
        return;
      }

      window.open(json.data.url, "_blank", "noopener,noreferrer");
    } catch {
      setFileError("Koneksi terputus saat meminta tautan unduhan.");
    } finally {
      setDownloadingFileId(null);
    }
  }

  async function handleDeleteFile(fileId: string) {
    setFileError(null);
    setFileSuccess(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/files/${fileId}`, {
        method: "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFileError(json?.error?.message ?? "Gagal menghapus file.");
        return;
      }
      await onChanged();
    } catch {
      setFileError("Koneksi terputus saat menghapus file.");
    }
  }

  async function handlePostComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCommentError(null);
    const trimmed = commentBody.trim();
    if (!trimmed) {
      setCommentError("Tuliskan komentar terlebih dahulu.");
      return;
    }

    setPostingComment(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setCommentError(json?.error?.message ?? "Gagal mengirim komentar.");
        return;
      }

      setCommentBody("");
      await onChanged();
    } catch {
      setCommentError("Koneksi terputus saat mengirim komentar.");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    setCommentError(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/comments/${commentId}`, {
        method: "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setCommentError(json?.error?.message ?? "Gagal menghapus komentar.");
        return;
      }
      await onChanged();
    } catch {
      setCommentError("Koneksi terputus saat menghapus komentar.");
    }
  }

  return (
    <>
      {migrationPending && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-xs text-[var(--status-warn-ink)]"
        >
          <p className="font-bold">Migrasi SQL 0015 belum dijalankan di Supabase</p>
          <p className="mt-1">
            Fitur unggah file langsung dan diskusi komentar membutuhkan tabel{" "}
            <code>task_comments</code>, <code>storage_files</code>, dan bucket privat{" "}
            <code>task-assets</code> dari migrasi 0015.
          </p>
        </div>
      )}

      {/* Direct File Uploads (Supabase Storage) */}
      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
          File Unggahan Langsung ({files.length})
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Disimpan privat di Supabase Storage dengan tautan unduhan bertanda tangan (signed URL). Untuk video berkapasitas besar di atas 10 MB, tetap gunakan tautan Google Drive di atas.
        </p>

        {fileError && (
          <div className="mt-3">
            <ErrorBanner title="Kendala unggahan file" message={fileError} />
          </div>
        )}

        {fileSuccess && (
          <div
            role="status"
            className="mt-3 rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3 py-2 text-xs font-medium text-[var(--status-ok-ink)]"
          >
            {fileSuccess}
          </div>
        )}

        {files.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            Belum ada file yang diunggah langsung pada tugas ini.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border-default)]">
            {files.map((file) => {
              const canDelete = isHeadOfMedia || file.uploaded_by === currentUserId;
              return (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {file.file_name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatFileSize(file.size_bytes)} ·{" "}
                      {file.uploader?.full_name ?? "Anggota"} ·{" "}
                      {formatDateTime(file.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={downloadingFileId === file.id}
                      onClick={() => handleDownloadFile(file.id)}
                      className="inline-flex min-h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                    >
                      {downloadingFileId === file.id ? "Menyiapkan..." : "Unduh"}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(file.id)}
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-[6px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <form
          onSubmit={handleUploadFile}
          className="mt-4 space-y-2 border-t border-[var(--border-default)] pt-4"
        >
          <label
            htmlFor={fileInputId}
            className="block text-xs font-semibold text-[var(--text-primary)]"
          >
            Unggah lampiran baru
          </label>
          <p className="text-xs text-[var(--text-muted)]">
            Maksimal 10 MB. Format didukung: PNG, JPG, WEBP, GIF, PDF, DOCX, XLSX, PPTX, MP4, MOV, MP3, TXT, CSV, ZIP.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept={ALLOWED_UPLOAD_ACCEPT_ATTR}
              disabled={migrationPending || uploading}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="field-control min-h-11 flex-1 file:mr-3 file:rounded-[4px] file:border-0 file:bg-[var(--bg-subtle)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={migrationPending || uploading || !selectedFile}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Mengunggah..." : "Unggah file"}
            </button>
          </div>
        </form>
      </section>

      {/* Task Discussion / Comments */}
      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-sm font-bold tracking-wider text-[var(--text-muted)] uppercase">
          Diskusi Tugas ({comments.length})
        </h2>

        {commentError && (
          <div className="mt-3">
            <ErrorBanner title="Kendala komentar" message={commentError} />
          </div>
        )}

        {comments.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            Belum ada diskusi pada tugas ini. Gunakan kolom komentar untuk koordinasi cepat dengan tim.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {comments.map((comment) => {
              const canDelete = isHeadOfMedia || comment.user_id === currentUserId;
              return (
                <li
                  key={comment.id}
                  className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <AvatarChip
                        name={comment.author?.full_name ?? "Anggota"}
                        size="sm"
                      />
                      <div>
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {comment.author?.full_name ?? "Anggota"}
                          {comment.author?.role && (
                            <span className="ml-1.5 font-normal text-[var(--text-muted)]">
                              ({ROLE_LABELS[comment.author.role]})
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {formatDateTime(comment.created_at)}
                        </p>
                      </div>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(comment.id)}
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-[4px] px-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger-ink)]"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                    {comment.body}
                  </p>
                </li>
              );
            })}
          </ol>
        )}

        <form
          onSubmit={handlePostComment}
          className="mt-4 space-y-2 border-t border-[var(--border-default)] pt-4"
        >
          <label
            htmlFor={commentInputId}
            className="block text-xs font-semibold text-[var(--text-primary)]"
          >
            Tulis komentar baru
          </label>
          <textarea
            id={commentInputId}
            rows={3}
            maxLength={4000}
            disabled={migrationPending || postingComment}
            placeholder="Tulis catatan koordinasi, pertanyaan brief, atau pembaruan progres..."
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            className="field-control"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={migrationPending || postingComment || !commentBody.trim()}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {postingComment ? "Mengirim..." : "Kirim komentar"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
