"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { ThemePreferenceControl } from "@/components/shared/theme-toggle";
import { ErrorBanner } from "@/components/ui/state-feedback";
import type { ProfileRow } from "@/types/database.types";

interface ProfileSettingsFormProps {
  profile: ProfileRow;
}

export function ProfileSettingsForm({ profile }: ProfileSettingsFormProps) {
  const router = useRouter();
  const fullNameId = useId();
  const avatarId = useId();

  const [fullName, setFullName] = useState(profile.full_name);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
          avatar_url: avatarUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan perubahan profil.");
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
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-3.5 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Profil Pengguna
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Peran akun dikelola secara administratif oleh Head of Media dan tidak dapat diubah mandiri.
        </p>

        <form onSubmit={handleSave} className="mt-4 max-w-xl space-y-4">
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

          <div>
            <label
              htmlFor={fullNameId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Nama lengkap
            </label>
            <input
              id={fullNameId}
              type="text"
              required
              minLength={2}
              maxLength={150}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor={avatarId}
              className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
            >
              URL Foto Profil (opsional)
            </label>
            <input
              id={avatarId}
              type="url"
              placeholder="https://..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="field-control"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : "Simpan profil"}
          </button>
        </form>
      </section>

      <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <ThemePreferenceControl />
      </section>
    </div>
  );
}
