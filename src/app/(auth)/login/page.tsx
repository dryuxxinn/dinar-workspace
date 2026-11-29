import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getWorkspaceBranding } from "@/features/workspace-settings";
import { BrandWordmark } from "@/components/shared/brand-wordmark";
import { ThemeToggleButton } from "@/components/shared/theme-toggle";
import { LoginForm } from "@/features/auth/components/login-form";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export const metadata: Metadata = {
  title: "Masuk Workspace",
};

interface LoginPageProps {
  searchParams: Promise<{ setup?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [params, branding] = await Promise.all([
    searchParams,
    getWorkspaceBranding(),
  ]);
  const supabaseConfigured = isSupabaseConfigured();

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <BrandWordmark compact branding={branding} />
        <ThemeToggleButton />
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:items-stretch lg:py-10">
        <section className="order-2 flex flex-col justify-between rounded-[11px] bg-[var(--hero-bg)] p-7 text-[var(--hero-ink)] sm:p-10 lg:order-1 lg:col-span-7">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-[var(--brand-gold)] uppercase">
              {branding.workspace_name} / Creative Operations
            </p>
            <h1 className="font-display mt-4 text-4xl leading-[1.06] font-semibold tracking-wide uppercase sm:text-5xl">
              Dari ide pertama, hingga karya terakhir.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--hero-muted)]">
              Satu workspace internal untuk mengelola brief, produksi konten, pemeriksaan QC, revisi, approval Head of Media, dan jadwal publikasi tim {branding.workspace_name}.
            </p>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6">
            <p className="font-editorial text-2xl text-[var(--brand-gold)] sm:text-3xl">
              {branding.tagline}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] font-semibold tracking-[0.18em] text-[var(--hero-muted)] uppercase">
              <span>Brief</span>
              <span aria-hidden="true">/</span>
              <span>Produksi</span>
              <span aria-hidden="true">/</span>
              <span>QC</span>
              <span aria-hidden="true">/</span>
              <span>Publikasi</span>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="login-heading"
          className="order-1 flex flex-col justify-center rounded-[11px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:order-2 lg:col-span-5"
        >
          <div className="mb-6">
            <h2
              id="login-heading"
              className="font-display text-2xl font-semibold tracking-wide text-[var(--text-primary)] uppercase"
            >
              Masuk ke Tim {branding.team_hub_label}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Verifikasi kredensial akun Anda untuk mengakses tugas produksi dan proyek aktif.
            </p>
          </div>

          <LoginForm
            supabaseConfigured={supabaseConfigured}
            initialAuthError={params.error === "auth_callback_failed"}
          />
        </section>
      </main>
    </div>
  );
}
