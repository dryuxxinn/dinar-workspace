"use client";

import { WorkspaceIcon } from "@/components/ui/workspace-icon";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2.5 text-[var(--status-danger-ink)]">
          <WorkspaceIcon name="alert" size={20} />
          <h1 className="font-display text-xl font-semibold tracking-wide uppercase">
            Terjadi gangguan tampilan
          </h1>
        </div>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Permintaan tidak dapat diselesaikan saat ini. Muat ulang halaman atau coba beberapa saat lagi.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex h-11 items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
        >
          Muat ulang halaman
        </button>
      </div>
    </main>
  );
}
