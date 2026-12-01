import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getWorkspaceBranding } from "@/features/workspace-settings";
import { BrandWordmark } from "@/components/shared/brand-wordmark";
import { ThemeToggleButton } from "@/components/shared/theme-toggle";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export const metadata: Metadata = {
  title: "Atur Ulang Password",
};

interface ResetPasswordPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const [params, branding] = await Promise.all([
    searchParams,
    getWorkspaceBranding(),
  ]);
  const supabaseConfigured = isSupabaseConfigured();

  let hasSession = false;
  if (supabaseConfigured) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasSession = Boolean(user);
    } catch {
      hasSession = false;
    }
  }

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
              {branding.workspace_name} / Keamanan Akun
            </p>
            <h1 className="font-display mt-4 text-4xl leading-[1.06] font-semibold tracking-wide uppercase sm:text-5xl">
              Atur ulang password akun Anda.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--hero-muted)]">
              Buat password baru yang kuat agar akses Anda ke tugas produksi, proyek aktif, dan aset tim {branding.workspace_name} tetap aman.
            </p>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6">
            <p className="font-editorial text-2xl text-[var(--brand-gold)] sm:text-3xl">
              {branding.tagline}
            </p>
          </div>
        </section>

        <section
          aria-labelledby="reset-heading"
          className="order-1 flex flex-col justify-center rounded-[11px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:order-2 lg:col-span-5"
        >
          <div className="mb-6">
            <h2
              id="reset-heading"
              className="font-display text-2xl font-semibold tracking-wide text-[var(--text-primary)] uppercase"
            >
              Buat Password Baru
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Masukkan password baru pilihan Anda lalu konfirmasi ulang.
            </p>
          </div>

          <ResetPasswordForm
            supabaseConfigured={supabaseConfigured}
            initialHasSession={hasSession}
            initialExpiredError={params.error === "expired"}
          />
        </section>
      </main>
    </div>
  );
}
