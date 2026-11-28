import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <p className="text-xs font-bold tracking-[0.12em] text-[var(--brand-khaki)] uppercase">
          404 Tidak Ditemukan
        </p>
        <h1 className="font-display mt-2 text-2xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Halaman tidak tersedia
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Tautan yang Anda buka tidak ditemukan atau berada di luar cakupan akses workspace Anda.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex h-11 items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
        >
          Kembali ke Ringkasan
        </Link>
      </div>
    </main>
  );
}
