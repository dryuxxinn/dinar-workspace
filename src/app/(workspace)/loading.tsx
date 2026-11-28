export default function WorkspaceRouteLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-6"
    >
      <div className="space-y-2">
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Memuat halaman workspace
        </p>
        <div
          aria-hidden="true"
          className="h-9 w-64 max-w-full rounded-[6px] bg-[var(--bg-subtle)]"
        />
        <p className="text-sm text-[var(--text-muted)]">
          Sedang mengambil data operasional terbaru dari server...
        </p>
      </div>

      <div
        aria-hidden="true"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div className="h-28 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        <div className="h-28 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        <div className="h-28 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)]" />
      </div>

      <div
        aria-hidden="true"
        className="h-64 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)]"
      />
    </div>
  );
}
