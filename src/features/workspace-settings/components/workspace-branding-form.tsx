"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ALLOWED_LOGO_ACCEPT_ATTR,
  MAX_LOGO_BYTES,
  type WorkspaceBranding,
} from "@/features/workspace-settings/schemas/workspace-settings.schema";
import { BrandWordmark } from "@/components/shared/brand-wordmark";
import { ErrorBanner } from "@/components/ui/state-feedback";

interface WorkspaceBrandingFormProps {
  initialBranding: WorkspaceBranding;
  migrationPending: boolean;
}

export function WorkspaceBrandingForm({
  initialBranding,
  migrationPending,
}: WorkspaceBrandingFormProps) {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const nameId = useId();
  const subtitleId = useId();
  const taglineId = useId();
  const teamLabelId = useId();
  const logoFileId = useId();

  const [branding, setBranding] = useState<WorkspaceBranding>(initialBranding);
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [savingText, setSavingText] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSaveBranding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSavingText(true);

    try {
      const response = await fetch("/api/workspace-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_name: branding.workspace_name.trim(),
          workspace_subtitle: branding.workspace_subtitle.trim(),
          tagline: branding.tagline.trim(),
          team_hub_label: branding.team_hub_label.trim(),
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(
          json?.error?.message ?? "Gagal menyimpan identitas workspace."
        );
        return;
      }

      if (json.data) {
        setBranding(json.data);
      }
      setSuccessMsg(
        "Identitas workspace diperbarui dan langsung berlaku di seluruh halaman."
      );
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat menyimpan identitas workspace.");
    } finally {
      setSavingText(false);
    }
  }

  async function handleUploadLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedLogoFile) {
      setErrorMsg("Pilih file gambar logo terlebih dahulu.");
      return;
    }

    if (selectedLogoFile.size > MAX_LOGO_BYTES) {
      setErrorMsg("Ukuran file logo maksimal 2 MB.");
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedLogoFile);

      const response = await fetch("/api/workspace-settings/logo", {
        method: "POST",
        body: formData,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal mengunggah logo workspace.");
        return;
      }

      if (json.data) {
        setBranding(json.data);
      }
      setSelectedLogoFile(null);
      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
      setSuccessMsg("Logo resmi workspace berhasil diunggah dan diterapkan.");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat mengunggah logo.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleRemoveLogo() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRemovingLogo(true);

    try {
      const response = await fetch("/api/workspace-settings/logo", {
        method: "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menghapus logo workspace.");
        return;
      }

      if (json.data) {
        setBranding(json.data);
      }
      setSuccessMsg("Logo kustom dihapus dan kembali ke monogram default.");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat menghapus logo.");
    } finally {
      setRemovingLogo(false);
    }
  }

  return (
    <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Identitas &amp; Branding Workspace
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Khusus Head of Media. Unggah logo resmi dan atur nama workspace serta tagline yang tampil di Sidebar, halaman Masuk, dan banner Home.
          </p>
        </div>
        <span className="rounded-[4px] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-khaki)]">
          Admin Head of Media
        </span>
      </div>

      {migrationPending && (
        <div
          role="status"
          className="mt-3 rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warn-ink)]"
        >
          Tabel <code>workspace_settings</code> dan bucket{" "}
          <code>workspace-branding</code> belum tersedia di Supabase. Jalankan migrasi SQL 0016 terlebih dahulu agar perubahan logo dan penamaan tersimpan permanen.
        </div>
      )}

      {errorMsg && (
        <div className="mt-3">
          <ErrorBanner title="Gagal memperbarui branding" message={errorMsg} />
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mt-3 rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        {/* Live Preview + Logo Upload */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
            <p className="mb-3 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Pratinjau Sidebar
            </p>
            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <BrandWordmark branding={branding} />
            </div>
          </div>

          <form
            onSubmit={handleUploadLogo}
            className="space-y-2.5 rounded-[8px] border border-[var(--border-default)] p-4"
          >
            <label
              htmlFor={logoFileId}
              className="block text-xs font-bold text-[var(--text-primary)]"
            >
              Unggah Logo Resmi Workspace
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Format PNG, JPG, WEBP, atau SVG transparan (maks. 2 MB, disarankan rasio persegi 1:1).
            </p>
            <input
              ref={logoInputRef}
              id={logoFileId}
              type="file"
              accept={ALLOWED_LOGO_ACCEPT_ATTR}
              disabled={migrationPending || uploadingLogo}
              onChange={(e) => setSelectedLogoFile(e.target.files?.[0] ?? null)}
              className="field-control min-h-11 file:mr-3 file:rounded-[4px] file:border-0 file:bg-[var(--bg-subtle)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={migrationPending || uploadingLogo || !selectedLogoFile}
                className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploadingLogo ? "Mengunggah..." : "Unggah logo"}
              </button>
              {branding.logo_url && (
                <button
                  type="button"
                  disabled={migrationPending || removingLogo}
                  onClick={handleRemoveLogo}
                  className="inline-flex h-11 cursor-pointer items-center rounded-[6px] border border-[var(--border-default)] px-3.5 text-xs font-semibold text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {removingLogo ? "Menghapus..." : "Hapus logo"}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Dynamic Workspace Naming & Tagline Form */}
        <form
          onSubmit={handleSaveBranding}
          className="space-y-4 lg:col-span-7"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={nameId}
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Nama Workspace
              </label>
              <input
                id={nameId}
                type="text"
                required
                minLength={2}
                maxLength={120}
                disabled={migrationPending || savingText}
                value={branding.workspace_name}
                onChange={(e) =>
                  setBranding((prev) => ({
                    ...prev,
                    workspace_name: e.target.value,
                  }))
                }
                placeholder="Contoh: DinarKR"
                className="field-control min-h-11"
              />
            </div>

            <div>
              <label
                htmlFor={subtitleId}
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Subjudul Workspace
              </label>
              <input
                id={subtitleId}
                type="text"
                required
                minLength={2}
                maxLength={120}
                disabled={migrationPending || savingText}
                value={branding.workspace_subtitle}
                onChange={(e) =>
                  setBranding((prev) => ({
                    ...prev,
                    workspace_subtitle: e.target.value,
                  }))
                }
                placeholder="Contoh: Media Workspace"
                className="field-control min-h-11"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={taglineId}
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Tagline / Slogan Workspace
            </label>
            <p className="mb-1.5 text-xs text-[var(--text-muted)]">
              Tampil pada banner utama halaman Home, sidebar kiri, dan halaman Masuk.
            </p>
            <input
              id={taglineId}
              type="text"
              required
              minLength={2}
              maxLength={160}
              disabled={migrationPending || savingText}
              value={branding.tagline}
              onChange={(e) =>
                setBranding((prev) => ({ ...prev, tagline: e.target.value }))
              }
              placeholder="Contoh: One Heart Greater Impact"
              className="field-control min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor={teamLabelId}
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Label Unit / Tim
            </label>
            <input
              id={teamLabelId}
              type="text"
              required
              minLength={2}
              maxLength={80}
              disabled={migrationPending || savingText}
              value={branding.team_hub_label}
              onChange={(e) =>
                setBranding((prev) => ({
                  ...prev,
                  team_hub_label: e.target.value,
                }))
              }
              placeholder="Contoh: Media"
              className="field-control min-h-11"
            />
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={migrationPending || savingText}
              className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingText ? "Menyimpan..." : "Simpan identitas workspace"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
