"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getVisibleNavItems } from "@/config/navigation";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { BrandWordmark } from "@/components/shared/brand-wordmark";
import { ThemeToggleButton } from "@/components/shared/theme-toggle";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import { useWorkspaceSync } from "@/hooks/use-workspace-sync";
import type { WorkspaceBranding } from "@/features/workspace-settings/schemas/workspace-settings.schema";
import type { ProfileRow } from "@/types/database.types";

interface WorkspaceShellProps {
  profile: ProfileRow;
  branding?: WorkspaceBranding;
  counts: {
    activeTasks: number;
    pendingApprovals: number;
    unreadNotifications: number;
  };
  children: ReactNode;
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Home",
  "/tasks": "Tugas produksi",
  "/projects": "Proyek & campaign",
  "/calendar": "Timeline & Kalender",
  "/approvals": "Approval & QC",
  "/team": "Tim & load kerja",
  "/timeline": "Timeline & Kalender",
  "/assets": "Asset",
  "/templates": "Template brief",
  "/activity": "Riwayat aktivitas",
  "/notifications": "Notifikasi",
  "/settings": "Pengaturan",
  "/api-docs": "API Docs (Swagger)",
};

function getPageBreadcrumb(pathname: string): string {
  for (const [prefix, label] of Object.entries(ROUTE_TITLES)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return label;
    }
  }
  return "Workspace";
}

export function WorkspaceShell({
  profile,
  branding,
  counts,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);

  const navItems = getVisibleNavItems(profile.role);
  const { syncMode, lastSyncedAt, isRefreshing, refreshNow } =
    useWorkspaceSync(true);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileMenuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileMenuOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileMenuOpen]);

  // Close mobile drawer when navigating to another route
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  function renderBadge(itemId: string) {
    if (itemId === "tasks" && counts.activeTasks > 0) {
      return (
        <span className="ml-auto rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
          {counts.activeTasks}
        </span>
      );
    }
    if (itemId === "approvals" && counts.pendingApprovals > 0) {
      return (
        <span className="ml-auto rounded-[4px] bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--status-warn-ink)]">
          {counts.pendingApprovals}
        </span>
      );
    }
    if (itemId === "notifications" && counts.unreadNotifications > 0) {
      return (
        <span className="ml-auto rounded-[4px] bg-[var(--status-danger-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--status-danger-ink)]">
          {counts.unreadNotifications}
        </span>
      );
    }
    return null;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-surface)] px-4 py-5">
      <div>
        <BrandWordmark branding={branding} />

        <nav aria-label="Navigasi utama workspace" className="mt-5 space-y-1">
          {navItems.map((item) => {
            if (item.comingSoon || !item.href) {
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="flex min-h-11 w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-sm font-medium text-[var(--text-muted)] opacity-70"
                >
                  <WorkspaceIcon name={item.icon} size={17} className="shrink-0" />
                  <span className="min-w-0 truncate">{item.label}</span>
                  <span className="ml-auto shrink-0 whitespace-nowrap rounded-[4px] border border-[var(--border-default)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                    Segera hadir
                  </span>
                </button>
              );
            }

            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2.5 rounded-[7px] px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <WorkspaceIcon name={item.icon} size={17} />
                <span className="truncate">{item.label}</span>
                {renderBadge(item.id)}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-3 border-t border-[var(--border-default)] pt-4">
        <div className="rounded-[6px] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  syncMode === "offline"
                    ? "var(--status-danger-ink)"
                    : "var(--status-ok-ink)",
              }}
            />
            <span>
              {syncMode === "realtime"
                ? "Sinkronisasi Realtime aktif"
                : syncMode === "offline"
                  ? "Koneksi offline"
                  : "Sinkron otomatis 30 detik"}
            </span>
          </div>
          {lastSyncedAt && (
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Terakhir dimuat {lastSyncedAt}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-default)] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <AvatarChip
              name={profile.full_name}
              avatarUrl={profile.avatar_url}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                {profile.full_name}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            aria-label="Keluar dari workspace"
            title="Keluar"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)]"
          >
            <WorkspaceIcon name="logout" size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-[var(--border-default)] lg:block">
        <div className="sticky top-0 h-dvh overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile navigation modal dialog */}
      <dialog
        ref={mobileDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-label="Menu navigasi workspace"
        onClose={() => setMobileMenuOpen(false)}
        className="workspace-dialog m-0 h-dvh max-h-dvh w-[min(280px,85vw)] rounded-none border-r border-[var(--border-default)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
          <span className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Menu Workspace
          </span>
          <button
            type="button"
            onClick={() => mobileDialogRef.current?.close()}
            aria-label="Tutup menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border border-[var(--border-default)]"
          >
            <WorkspaceIcon name="close" size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 h-[68px] border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
          <div className="flex h-full w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[var(--border-default)] text-[var(--text-primary)] lg:hidden"
              >
                <WorkspaceIcon name="menu" size={18} />
              </button>

              <p className="truncate text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                Workspace / Tim {branding?.team_hub_label ?? "Media"} /{" "}
                <span className="font-bold text-[var(--text-primary)]">
                  {getPageBreadcrumb(pathname)}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-[4px] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] md:inline-flex">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
                />
                Akses privat
              </span>

              <ThemeToggleButton />

              <button
                type="button"
                onClick={refreshNow}
                disabled={isRefreshing}
                aria-label="Muat ulang data workspace"
                title="Muat ulang data workspace"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <WorkspaceIcon name="refresh" size={16} />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
