export default function GlobalLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6"
    >
      <div className="w-full max-w-sm rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center">
        <p className="font-display text-lg font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Memuat DinarKR Media Workspace
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Sedang menyiapkan sesi dan data operasional tim media.
        </p>
      </div>
    </div>
  );
}
