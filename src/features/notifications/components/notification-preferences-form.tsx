"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ErrorBanner } from "@/components/ui/state-feedback";
import type { UpdateNotificationPreferencesInput } from "@/features/notifications";

interface NotificationPreferencesFormProps {
  initialPreferences: UpdateNotificationPreferencesInput;
  migrationPending: boolean;
  emailProviderConfigured: boolean;
}

export function NotificationPreferencesForm({
  initialPreferences,
  migrationPending,
  emailProviderConfigured,
}: NotificationPreferencesFormProps) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<UpdateNotificationPreferencesInput>(
    initialPreferences
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);

    try {
      const response = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menyimpan preferensi notifikasi.");
        return;
      }

      setSuccessMsg("Preferensi notifikasi email berhasil disimpan.");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat menyimpan preferensi notifikasi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Preferensi Notifikasi Email
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Notifikasi in-app di workspace selalu aktif. Atur pengiriman salinan email untuk kejadian penting di bawah ini.
          </p>
        </div>

        <span
          className={`inline-flex rounded-[4px] px-2.5 py-1 text-xs font-semibold ${
            emailProviderConfigured
              ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
          }`}
        >
          {emailProviderConfigured
            ? "Layanan email server aktif"
            : "Email server opsional belum aktif"}
        </span>
      </div>

      {migrationPending && (
        <div
          role="status"
          className="mt-3 rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warn-ink)]"
        >
          Tabel <code>notification_preferences</code> belum tersedia di database. Jalankan migrasi SQL 0015 terlebih dahulu sebelum menyimpan preferensi email.
        </div>
      )}

      {errorMsg && (
        <div className="mt-3">
          <ErrorBanner title="Gagal menyimpan preferensi" message={errorMsg} />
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

      <form onSubmit={handleSubmit} className="mt-4 max-w-xl space-y-3">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
          <input
            type="checkbox"
            checked={prefs.email_enabled}
            disabled={migrationPending || saving}
            onChange={(e) =>
              setPrefs((prev) => ({ ...prev, email_enabled: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
          />
          <div>
            <span className="block text-sm font-bold text-[var(--text-primary)]">
              Aktifkan notifikasi email eksternal
            </span>
            <span className="block text-xs text-[var(--text-muted)]">
              Kirim ringkasan kejadian ke alamat email akun Anda saat layanan Resend aktif di server.
            </span>
          </div>
        </label>

        <fieldset
          disabled={!prefs.email_enabled || migrationPending || saving}
          className="space-y-2 pl-1 disabled:opacity-50"
        >
          <legend className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Kategori email yang dikirim
          </legend>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_on_assigned}
              onChange={(e) =>
                setPrefs((prev) => ({
                  ...prev,
                  email_on_assigned: e.target.checked,
                }))
              }
              className="h-4 w-4 shrink-0 cursor-pointer"
            />
            <span className="text-[var(--text-primary)]">
              Penugasan tugas produksi baru
            </span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_on_qc}
              onChange={(e) =>
                setPrefs((prev) => ({
                  ...prev,
                  email_on_qc: e.target.checked,
                }))
              }
              className="h-4 w-4 shrink-0 cursor-pointer"
            />
            <span className="text-[var(--text-primary)]">
              Komentar diskusi tugas dan keputusan QC (approval / revisi)
            </span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_on_deadline}
              onChange={(e) =>
                setPrefs((prev) => ({
                  ...prev,
                  email_on_deadline: e.target.checked,
                }))
              }
              className="h-4 w-4 shrink-0 cursor-pointer"
            />
            <span className="text-[var(--text-primary)]">
              Pengingat otomatis deadline H-1 (24 jam sebelum tenggat)
            </span>
          </label>
        </fieldset>

        <div className="pt-1">
          <button
            type="submit"
            disabled={migrationPending || saving}
            className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan preferensi notifikasi"}
          </button>
        </div>
      </form>
    </section>
  );
}
