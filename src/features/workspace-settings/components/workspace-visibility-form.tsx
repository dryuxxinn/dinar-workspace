"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ErrorBanner } from "@/components/ui/state-feedback";

interface WorkspaceVisibilityFormProps {
  initialEnabled: boolean;
  migrationPending: boolean;
}

export function WorkspaceVisibilityForm({
  initialEnabled,
  migrationPending,
}: WorkspaceVisibilityFormProps) {
  const router = useRouter();
  const headingId = useId();
  const toggleId = useId();

  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);

    try {
      const response = await fetch("/api/workspace-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allow_cross_team_task_visibility: enabled,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(
          json?.error?.message ?? "Gagal menyimpan aturan visibilitas workspace."
        );
        return;
      }

      setSuccessMsg(
        enabled
          ? "Mode terbuka aktif: seluruh anggota kini dapat melihat tugas, proyek, dan campaign tim lain (hanya lihat)."
          : "Mode privat aktif: anggota tim kembali hanya melihat tugas dan proyek miliknya sendiri."
      );
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat menyimpan aturan visibilitas.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id={headingId}
            className="text-base font-bold text-[var(--text-primary)]"
          >
            Aturan Visibilitas Tugas, Proyek &amp; Campaign
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Khusus Head of Media. Atur apakah anggota Tim Kreatif dapat melihat tugas, proyek, dan campaign milik rekan tim lainnya.
          </p>
        </div>

        <span
          className={`inline-flex rounded-[4px] px-2.5 py-1 text-xs font-semibold ${
            enabled
              ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
          }`}
        >
          {enabled ? "Mode Terbuka (Hanya Lihat)" : "Mode Privat (Default)"}
        </span>
      </div>

      {migrationPending && (
        <div
          role="status"
          className="mt-3 rounded-[6px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warn-ink)]"
        >
          Kolom <code>allow_cross_team_task_visibility</code> belum tersedia di database. Jalankan migrasi SQL 0020 di Supabase terlebih dahulu agar aturan ini dapat diaktifkan.
        </div>
      )}

      {errorMsg && (
        <div className="mt-3">
          <ErrorBanner
            title="Gagal memperbarui aturan visibilitas"
            message={errorMsg}
          />
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-[6px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-ok-ink)]"
        >
          {successMsg}
        </div>
      )}

      <form
        aria-labelledby={headingId}
        onSubmit={handleSubmit}
        className="mt-4 max-w-2xl space-y-4"
      >
        <label
          htmlFor={toggleId}
          className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5"
        >
          <input
            id={toggleId}
            name="allow_cross_team_task_visibility"
            type="checkbox"
            checked={enabled}
            disabled={migrationPending || saving}
            onChange={(e) => setEnabled(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
          />
          <div className="space-y-1">
            <span className="block text-sm font-bold text-[var(--text-primary)]">
              Izinkan seluruh anggota saling melihat tugas, proyek, dan campaign
            </span>
            <span className="block text-xs leading-relaxed text-[var(--text-muted)]">
              Saat aktif, setiap anggota dapat melihat seluruh Proyek &amp; campaign, Tugas produksi, dan jadwal Timeline/Kalender tim lain dalam mode hanya lihat (read-only). Tugas milik sendiri berprioritas Mendesak tetap otomatis muncul paling atas, sedangkan aksi ubah status, checklist, dan komentar tetap terkunci khusus PIC tugas &amp; Head of Media.
            </span>
          </div>
        </label>

        <button
          type="submit"
          disabled={migrationPending || saving}
          className="inline-flex h-11 cursor-pointer items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan aturan visibilitas"}
        </button>
      </form>
    </section>
  );
}
