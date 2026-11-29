import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getWorkspaceAuthState } from "@/lib/permissions/permissions";
import { getWorkspaceBranding } from "@/features/workspace-settings";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=required");
  }

  const authState = await getWorkspaceAuthState();

  if (authState.status === "unauthenticated") {
    redirect("/login");
  }

  if (authState.status !== "authenticated") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="w-full max-w-md rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
          <h1 className="font-display text-xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Akses akun belum aktif
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {authState.status === "inactive"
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

  const { supabase, userId, profile } = authState.context;

  // Prefer single-RPC sidebar counts (migration 0013); fall back seamlessly if not yet applied.
  let counts = {
    activeTasks: 0,
    pendingApprovals: 0,
    unreadNotifications: 0,
  };

  const [{ data: rpcCounts, error: rpcError }, branding] = await Promise.all([
    supabase.rpc("get_workspace_shell_counts"),
    getWorkspaceBranding(),
  ]);

  if (!rpcError && Array.isArray(rpcCounts) && rpcCounts[0]) {
    counts = {
      activeTasks: Number(rpcCounts[0].active_tasks ?? 0),
      pendingApprovals: Number(rpcCounts[0].pending_approvals ?? 0),
      unreadNotifications: Number(rpcCounts[0].unread_notifications ?? 0),
    };
  } else {
    const [activeTasksRes, pendingApprovalsRes, unreadNotifsRes] =
      await Promise.all([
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
          .eq("user_id", userId)
          .eq("is_read", false),
      ]);

    counts = {
      activeTasks: activeTasksRes.count ?? 0,
      pendingApprovals: pendingApprovalsRes.count ?? 0,
      unreadNotifications: unreadNotifsRes.count ?? 0,
    };
  }

  return (
    <WorkspaceShell profile={profile} branding={branding} counts={counts}>
      {children}
    </WorkspaceShell>
  );
}
