"use client";

import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import {
  ALLOWED_AVATAR_ACCEPT_ATTR,
  isAllowedAvatarMimeType,
  MAX_AVATAR_BYTES,
} from "@/features/auth/schemas/auth.schema";
import { ThemePreferenceControl } from "@/components/shared/theme-toggle";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { ErrorBanner } from "@/components/ui/state-feedback";
import type { ProfileRow } from "@/types/database.types";

interface ProfileSettingsFormProps {
  profile: ProfileRow;
}

export function ProfileSettingsForm({ profile }: ProfileSettingsFormProps) {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const profileHeadingId = useId();
  const fullNameId = useId();
  const avatarFileId = useId();
  const avatarHelpId = useId();

  const [fullName, setFullName] = useState(profile.full_name);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile.avatar_url ?? null
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleAvatarFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isAllowedAvatarMimeType(file.type)) {
      setErrorMsg("Format foto profil harus berupa gambar PNG, JPG, atau WEBP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setErrorMsg("Ukuran file foto profil maksimal 2 MB.");
      event.target.value = "";
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          json?.error?.message ?? "Gagal mengunggah foto profil ke Supabase Storage."
        );
        return;
      }

      if (json?.data && typeof json.data.avatar_url !== "undefined") {
        setAvatarUrl(json.data.avatar_url ?? null);
      }
      setSuccessMsg(
        json?.meta?.message ??
          "Foto profil berhasil diunggah ke Supabase Storage."
      );
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat mengunggah foto profil.");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }
    }
  }

  async function handleRemoveAvatar() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRemovingAvatar(true);

    try {
      const res = await fetch("/api/profile/avatar", {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menghapus foto profil.");
        return;
      }

      setAvatarUrl(null);
      setSuccessMsg(
        json?.meta?.message ??
          "Foto profil dihapus dan kembali ke avatar inisial."
      );
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat menghapus foto profil.");
    } finally {
      setRemovingAvatar(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menyimpan perubahan profil.");
        return;
      }
      setSuccessMsg("Perubahan profil berhasil disimpan.");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat menyimpan profil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Pengaturan Akun &amp; Tampilan
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Pengaturan Workspace
        </h1>
      </div>

      {errorMsg && <ErrorBanner message={errorMsg} />}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <h2
          id={profileHeadingId}
          className="text-base font-bold text-[var(--text-primary)]"
        >
          Profil Pengguna
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Peran akun dikelola secara administratif oleh Head of Media dan tidak dapat diubah mandiri.
        </p>

        <div className="mt-4 max-w-xl space-y-5">
          <div className="grid gap-3 rounded-[6px] bg-[var(--bg-subtle)] p-3.5 text-xs sm:grid-cols-2">
            <div>
              <span className="font-semibold text-[var(--text-muted)]">Email</span>
              <p className="mt-0.5 font-bold text-[var(--text-primary)]">
                {profile.email}
              </p>
            </div>
            <div>
              <span className="font-semibold text-[var(--text-muted)]">Peran Workspace</span>
              <p className="mt-0.5 font-bold text-[var(--text-primary)]">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>
          </div>

          {/* Direct File Upload to Supabase Storage */}
          <div className="rounded-[8px] border border-[var(--border-default)] p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <AvatarChip
                name={fullName.trim() || profile.full_name}
                avatarUrl={avatarUrl}
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <label
                  htmlFor={avatarFileId}
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Foto Profil
                </label>
                <p id={avatarHelpId} className="text-xs text-[var(--text-muted)]">
                  Format PNG, JPG, atau WEBP (maks. 2 MB). File yang dipilih langsung tersimpan ke Supabase Storage.
                </p>
                <input
                  ref={avatarInputRef}
                  id={avatarFileId}
                  name="avatar_file"
                  type="file"
                  accept={ALLOWED_AVATAR_ACCEPT_ATTR}
                  aria-describedby={avatarHelpId}
                  disabled={uploadingAvatar || removingAvatar}
                  onChange={handleAvatarFileChange}
                  className="field-control min-h-11 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 file:mr-3 file:cursor-pointer file:rounded-[4px] file:border-0 file:bg-[var(--bg-subtle)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)]"
                />
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {uploadingAvatar && (
                    <span
                      role="status"
                      aria-live="polite"
                      className="text-xs font-semibold text-[var(--brand-primary)]"
                    >
                      Mengunggah foto ke Supabase Storage...
                    </span>
                  )}
                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingAvatar || removingAvatar}
                      onClick={handleRemoveAvatar}
                      className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {removingAvatar ? "Menghapus foto..." : "Hapus foto"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <form
            aria-labelledby={profileHeadingId}
            onSubmit={handleSave}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor={fullNameId}
                className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
              >
                Nama lengkap
              </label>
              <input
                id={fullNameId}
                name="full_name"
                type="text"
                required
                minLength={2}
                maxLength={150}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="field-control min-h-11"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan profil"}
            </button>
          </form>
        </div>
      </section>

      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <ThemePreferenceControl />
      </section>
    </div>
  );
}
