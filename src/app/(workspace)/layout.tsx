import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=required");
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="w-full max-w-md rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
          <h1 className="font-display text-xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Akses akun belum aktif
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {profile
              ? "Akun Anda berstatus nonaktif di workspace. Hubungi Head of Media untuk mengaktifkan kembali."
              : "Akun autentikasi Anda belum dihubungkan dengan profil di tabel public.profiles."}
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)]"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      </main>
    );
  }

  const [activeTasksRes, pendingApprovalsRes, unreadNotifsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null)
      .not("status", "in", "(completed,cancelled)"),
    profile.role === "head_of_media"
      ? supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .is("archived_at", null)
          .eq("status", "in_review")
      : Promise.resolve({ count: 0 }),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
  ]);

  return (
    <WorkspaceShell
      profile={profile}
      counts={{
        activeTasks: activeTasksRes.count ?? 0,
        pendingApprovals: pendingApprovalsRes.count ?? 0,
        unreadNotifications: unreadNotifsRes.count ?? 0,
      }}
    >
      {children}
    </WorkspaceShell>
  );
}
