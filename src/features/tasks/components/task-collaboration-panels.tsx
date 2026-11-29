"use client";

import { useId, useState, type FormEvent } from "react";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { formatDateTime } from "@/lib/utils/format";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ErrorBanner } from "@/components/ui/state-feedback";
/* [DISABLED TEMPORARILY] Fitur File Unggahan Langsung dinonaktifkan sementara.
import { useRef } from "react";
import {
  ALLOWED_UPLOAD_ACCEPT_ATTR,
  formatFileSize,
  MAX_UPLOAD_BYTES,
} from "@/features/tasks/schemas/collaboration.schema";
*/
import type {
  StorageFileWithUploader,
  TaskCommentWithAuthor,
} from "@/features/tasks";

interface TaskCollaborationPanelsProps {
  taskId: string;
  comments: TaskCommentWithAuthor[];
  files?: StorageFileWithUploader[];
  migrationPending: boolean;
  currentUserId: string;
  isHeadOfMedia: boolean;
  canComment?: boolean;
  onChanged: () => Promise<void>;
}

export function TaskCollaborationPanels({
  taskId,
  comments,
  migrationPending,
  currentUserId,
  isHeadOfMedia,
  canComment = true,
  onChanged,
}: TaskCollaborationPanelsProps) {
  const commentInputId = useId();

  /* [DISABLED TEMPORARILY] State & handler untuk File Unggahan Langsung (Supabase Storage)
   * dinonaktifkan sementara agar tidak terlihat dan tidak dapat digunakan dulu.
   *
   * const fileInputId = useId();
   * const fileInputRef = useRef<HTMLInputElement>(null);
   * const [selectedFile, setSelectedFile] = useState<File | null>(null);
   * const [uploading, setUploading] = useState(false);
   * const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
   * const [fileError, setFileError] = useState<string | null>(null);
   * const [fileSuccess, setFileSuccess] = useState<string | null>(null);
   *
   * async function handleUploadFile(event: FormEvent<HTMLFormElement>) {
   *   event.preventDefault();
   *   setFileError(null);
   *   setFileSuccess(null);
   *   if (!selectedFile) {
   *     setFileError("Pilih file terlebih dahulu sebelum mengunggah.");
   *     return;
   *   }
   *   if (selectedFile.size > MAX_UPLOAD_BYTES) {
   *     setFileError("Ukuran file melebihi batas 10 MB.");
   *     return;
   *   }
   *   setUploading(true);
   *   try {
   *     const formData = new FormData();
   *     formData.append("file", selectedFile);
   *     const response = await fetch(`/api/tasks/${taskId}/files`, {
   *       method: "POST",
   *       body: formData,
   *     });
   *     const json = await response.json().catch(() => ({}));
   *     if (!response.ok) {
   *       setFileError(json?.error?.message ?? "Gagal mengunggah file.");
   *       return;
   *     }
   *     setSelectedFile(null);
   *     if (fileInputRef.current) fileInputRef.current.value = "";
   *     setFileSuccess("File berhasil diunggah ke penyimpanan privat tugas.");
   *     await onChanged();
   *   } catch {
   *     setFileError("Koneksi terputus saat mengunggah file.");
   *   } finally {
   *     setUploading(false);
   *   }
   * }
   *
   * async function handleDownloadFile(fileId: string) {
   *   setFileError(null);
   *   setDownloadingFileId(fileId);
   *   try {
   *     const response = await fetch(`/api/tasks/${taskId}/files/${fileId}`);
   *     const json = await response.json().catch(() => ({}));
   *     if (!response.ok || !json?.data?.url) {
   *       setFileError(json?.error?.message ?? "Gagal membuat tautan unduhan.");
   *       return;
   *     }
   *     window.open(json.data.url, "_blank", "noopener,noreferrer");
   *   } catch {
   *     setFileError("Koneksi terputus saat meminta tautan unduhan.");
   *   } finally {
   *     setDownloadingFileId(null);
   *   }
   * }
   *
   * async function handleDeleteFile(fileId: string) {
   *   setFileError(null);
   *   setFileSuccess(null);
   *   try {
   *     const response = await fetch(`/api/tasks/${taskId}/files/${fileId}`, {
   *       method: "DELETE",
   *     });
   *     const json = await response.json().catch(() => ({}));
   *     if (!response.ok) {
   *       setFileError(json?.error?.message ?? "Gagal menghapus file.");
   *       return;
   *     }
   *     await onChanged();
   *   } catch {
   *     setFileError("Koneksi terputus saat menghapus file.");
   *   }
   * }
   */

  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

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
            Fitur diskusi komentar membutuhkan tabel{" "}
            <code>task_comments</code> dari migrasi 0015.
          </p>
        </div>
      )}

      {/*
        [DISABLED TEMPORARILY] Panel "File Unggahan Langsung" (Supabase Storage)
        dinonaktifkan sementara agar tidak tampil dan tidak dapat digunakan dulu.
        Untuk mengaktifkan kembali: buka komentar state/handler di atas, bagian JSX ini,
        endpoint /api/tasks/[taskId]/files*, serta query storage_files di task.service.ts.

      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <h2>File Unggahan Langsung</h2>
        ...
      </section>
      */}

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
            {canComment
              ? "Belum ada diskusi pada tugas ini. Gunakan kolom komentar untuk koordinasi cepat dengan tim."
              : "Belum ada diskusi pada tugas ini."}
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
                        avatarUrl={comment.author?.avatar_url}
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

        {canComment ? (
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
        ) : (
          <p className="mt-4 border-t border-[var(--border-default)] pt-3 text-xs text-[var(--text-muted)]">
            Mode hanya lihat: hanya PIC yang ditugaskan dan Head of Media yang dapat menulis komentar pada tugas ini.
          </p>
        )}
      </section>
    </>
  );
}
