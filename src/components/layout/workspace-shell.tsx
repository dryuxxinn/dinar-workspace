"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  getVisibleNavItems,
  type NavIconName,
  type NavItemConfig,
} from "@/config/navigation";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { BrandWordmark } from "@/components/shared/brand-wordmark";
import { ThemeToggleButton } from "@/components/shared/theme-toggle";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import {
  showWorkspaceToast,
  WorkspaceToastRegion,
} from "@/components/ui/workspace-toast";
import { useWorkspaceSync } from "@/hooks/use-workspace-sync";
import { closeTopLayerDialog } from "@/lib/utils/top-layer-exit";
import {
  DEFAULT_WORKSPACE_BRANDING,
  getWorkspaceMonogram,
  type WorkspaceBranding,
} from "@/features/workspace-settings/schemas/workspace-settings.schema";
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

type NavLayoutMode = "sidebar" | "top";

interface SidebarGroupDef {
  id: string;
  label: string;
  icon: NavIconName;
  itemIds: string[];
}

interface ResolvedSidebarGroup {
  id: string;
  label: string;
  icon: NavIconName;
  items: NavItemConfig[];
}

const SIDEBAR_STORAGE_KEY = "dinarkr-sidebar-collapsed";
const NAV_LAYOUT_STORAGE_KEY = "dinarkr-nav-layout";

const PRIMARY_TOP_NAV_IDS = new Set([
  "dashboard",
  "tasks",
  "projects",
  "timeline",
  "assets",
  "approvals",
  "team",
]);

const SECONDARY_TOP_NAV_IDS = new Set([
  "templates",
  "activity",
  "settings",
  "api-docs",
]);

const TOP_PILL_LABELS: Record<string, string> = {
  dashboard: "Home",
  tasks: "Tugas",
  projects: "Proyek",
  timeline: "Timeline",
  assets: "Asset",
  approvals: "Approval",
  team: "Tim",
};

const SIDEBAR_GROUP_DEFS: readonly SidebarGroupDef[] = [
  {
    id: "produksi",
    label: "Produksi",
    icon: "tasks",
    itemIds: ["tasks", "projects", "timeline"],
  },
  {
    id: "qc",
    label: "QC & Standar",
    icon: "approvals",
    itemIds: ["approvals", "templates"],
  },
  {
    id: "tim",
    label: "Tim & Asset",
    icon: "team",
    itemIds: ["assets", "team", "activity"],
  },
  {
    id: "sistem",
    label: "Sistem",
    icon: "settings",
    itemIds: ["notifications", "settings", "api-docs"],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Home",
  "/tasks": "Tugas Produksi",
  "/projects": "Proyek & Campaign",
  "/timeline": "Timeline & Kalender",
  "/calendar": "Timeline & Kalender",
  "/assets": "Asset",
  "/approvals": "Approval & QC",
  "/team": "Tim & Load Kerja",
  "/templates": "Template Brief",
  "/activity": "Riwayat Aktivitas",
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

function getFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "Pengguna";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

function isNavItemActive(pathname: string, href: string | null): boolean {
  if (!href) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ChevronIcon({
  direction,
  size = 14,
  className,
}: {
  direction: "left" | "right" | "down" | "up";
  size?: number;
  className?: string;
}) {
  const rotation =
    direction === "left"
      ? "rotate-90"
      : direction === "right"
        ? "-rotate-90"
        : direction === "up"
          ? "rotate-180"
          : "";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`transition-transform duration-200 ${rotation} ${className ?? ""}`}
    >
      <polyline points="5 8 10 13 15 8" />
    </svg>
  );
}

function LayoutModeIcon({ target }: { target: NavLayoutMode }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="3" width="15" height="14" rx="3" />
      {target === "top" ? (
        <line x1="2.5" y1="7.5" x2="17.5" y2="7.5" />
      ) : (
        <line x1="7.5" y1="3" x2="7.5" y2="17" />
      )}
    </svg>
  );
}

export function WorkspaceShell({
  profile,
  branding = DEFAULT_WORKSPACE_BRANDING,
  counts,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Default desktop layout: left collapsible sidebar (collapsed to Mini Icon Rail)
  const [navLayout, setNavLayout] = useState<NavLayoutMode>("sidebar");
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    produksi: true,
    qc: true,
    tim: true,
    sistem: false,
  });
  const [activeFlyoutId, setActiveFlyoutId] = useState<string | null>(null);

  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const flyoutCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navItems = getVisibleNavItems(profile.role);
  const navById = new Map(navItems.map((item) => [item.id, item]));
  const dashboardItem = navById.get("dashboard") ?? null;

  const primaryTopNavItems = navItems.filter((item) =>
    PRIMARY_TOP_NAV_IDS.has(item.id)
  );
  const secondaryTopNavItems = navItems.filter((item) =>
    SECONDARY_TOP_NAV_IDS.has(item.id)
  );

  const groups: ResolvedSidebarGroup[] = SIDEBAR_GROUP_DEFS.map((def) => ({
    id: def.id,
    label: def.label,
    icon: def.icon,
    items: def.itemIds
      .map((id) => navById.get(id))
      .filter((item): item is NavItemConfig => Boolean(item)),
  })).filter((group) => group.items.length > 0);

  const { syncMode, lastSyncedAt, isRefreshing, refreshNow } =
    useWorkspaceSync(true);

  const logoUrl =
    branding.logo_url?.trim() ||
    process.env.NEXT_PUBLIC_BRAND_LOGO_URL?.trim() ||
    null;
  const monogram = getWorkspaceMonogram(branding.workspace_name);
  const firstName = getFirstName(profile.full_name);

  // Hydrate persisted navigation layout & sidebar collapse preferences
  useEffect(() => {
    try {
      const savedLayout = window.localStorage.getItem(NAV_LAYOUT_STORAGE_KEY);
      if (savedLayout === "top" || savedLayout === "sidebar") {
        setNavLayout(savedLayout);
      }
      const savedCollapsed = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (savedCollapsed === "0") {
        setIsCollapsed(false);
      } else if (savedCollapsed === "1") {
        setIsCollapsed(true);
      }
    } catch {
      // Keep default sidebar collapsed layout when storage is unavailable
    }
  }, []);

  // Automatically expand the folder group that owns the active route
  useEffect(() => {
    for (const group of groups) {
      if (group.items.some((item) => isNavItemActive(pathname, item.href))) {
        setOpenGroups((prev) =>
          prev[group.id] ? prev : { ...prev, [group.id]: true }
        );
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Sync mobile <dialog> open/close state
  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileMenuOpen) {
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      void closeTopLayerDialog(dialog);
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      void closeTopLayerDialog(dialog);
    };
    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
    };
  }, []);

  // Close menus & flyouts on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setActiveFlyoutId(null);
  }, [pathname]);

  // Close profile dropdown and collapsed flyout on outside click or Escape
  useEffect(() => {
    if (!profileMenuOpen && !activeFlyoutId) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        activeFlyoutId &&
        sidebarRef.current &&
        !sidebarRef.current.contains(target)
      ) {
        setActiveFlyoutId(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        setActiveFlyoutId(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileMenuOpen, activeFlyoutId]);

  useEffect(() => {
    return () => {
      if (flyoutCloseTimerRef.current) {
        clearTimeout(flyoutCloseTimerRef.current);
      }
    };
  }, []);

  function switchNavLayout(nextMode: NavLayoutMode) {
    if (nextMode === navLayout) return;
    setNavLayout(nextMode);
    setActiveFlyoutId(null);
    try {
      window.localStorage.setItem(NAV_LAYOUT_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage write errors
    }
    showWorkspaceToast({
      title:
        nextMode === "top"
          ? "Navigasi dipindah ke atas"
          : "Navigasi dipindah ke samping",
      description:
        nextMode === "top"
          ? "Tampilan Top Pill Navbar aktif."
          : "Tampilan Sidebar Kiri aktif.",
      variant: "info",
    });
  }

  function toggleCollapsed() {
    setIsCollapsed((prev) => {
      const next = !prev;
      setActiveFlyoutId(null);
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }

  function openFlyout(id: string) {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
    setActiveFlyoutId(id);
  }

  function scheduleFlyoutClose() {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
    }
    flyoutCloseTimerRef.current = setTimeout(() => {
      setActiveFlyoutId(null);
    }, 150);
  }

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

  function handleManualRefresh() {
    refreshNow();
    showWorkspaceToast({
      title: "Data workspace diperbarui",
      description: "Menyegarkan data halaman terbaru.",
      variant: "info",
    });
  }

  function getItemBadgeCount(itemId: string): number {
    if (itemId === "tasks") return counts.activeTasks;
    if (itemId === "approvals") return counts.pendingApprovals;
    if (itemId === "notifications") return counts.unreadNotifications;
    return 0;
  }

  function getGroupBadgeCount(groupId: string): number {
    if (groupId === "produksi") return counts.activeTasks;
    if (groupId === "qc") return counts.pendingApprovals;
    if (groupId === "sistem") return counts.unreadNotifications;
    return 0;
  }

  function renderItemBadge(itemId: string) {
    const count = getItemBadgeCount(itemId);
    if (count <= 0) return null;

    if (itemId === "approvals") {
      return (
        <span className="ml-auto rounded-full bg-[var(--status-warn-bg)] px-2 py-0.5 text-[11px] leading-none font-bold text-[var(--status-warn-ink)] tabular-nums">
          {count}
        </span>
      );
    }
    if (itemId === "notifications") {
      return (
        <span className="ml-auto rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-[11px] leading-none font-bold text-[var(--status-danger-ink)] tabular-nums">
          {count}
        </span>
      );
    }
    return (
      <span className="ml-auto rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] leading-none font-bold text-[var(--text-primary)] tabular-nums">
        {count}
      </span>
    );
  }

  function renderTopPillBadge(itemId: string, isActive: boolean) {
    if (itemId === "tasks" && counts.activeTasks > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums ${
            isActive
              ? "bg-white/20 text-[var(--brand-primary-ink)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
          }`}
        >
          {counts.activeTasks}
        </span>
      );
    }
    if (itemId === "approvals" && counts.pendingApprovals > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums ${
            isActive
              ? "bg-[var(--brand-gold)] text-[#14282f]"
              : "bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]"
          }`}
        >
          {counts.pendingApprovals}
        </span>
      );
    }
    return null;
  }

  const syncStatusLabel =
    syncMode === "realtime"
      ? "Sinkronisasi Realtime aktif"
      : syncMode === "offline"
        ? "Koneksi offline"
        : "Sinkron otomatis 30 detik";

  const isNotificationsActive = isNavItemActive(pathname, "/notifications");
  const isDashboardActive = isNavItemActive(
    pathname,
    dashboardItem?.href ?? "/dashboard"
  );
  const isTopMode = navLayout === "top";

  function renderExpandedNavigation() {
    return (
      <nav aria-label="Navigasi utama workspace" className="space-y-1.5">
        {dashboardItem?.href && (
          <Link
            href={dashboardItem.href}
            aria-current={isDashboardActive ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-sm font-bold transition-all ${
              isDashboardActive
                ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-[0_8px_18px_-6px_rgba(29,66,79,0.45)]"
                : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <WorkspaceIcon name="dashboard" size={18} className="shrink-0" />
            <span className="truncate">{dashboardItem.label}</span>
          </Link>
        )}

        <div className="space-y-1 pt-1">
          {groups.map((group) => {
            const isExpanded = Boolean(openGroups[group.id]);
            const hasActiveChild = group.items.some((item) =>
              isNavItemActive(pathname, item.href)
            );
            const groupBadge = getGroupBadgeCount(group.id);

            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isExpanded}
                  className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[13px] px-3.5 py-2 text-left text-[13px] font-bold transition-colors ${
                    hasActiveChild
                      ? "text-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <WorkspaceIcon
                    name={group.icon}
                    size={17}
                    className={`shrink-0 ${
                      hasActiveChild
                        ? "text-[var(--brand-primary)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate">{group.label}</span>
                  {!isExpanded && groupBadge > 0 && (
                    <span className="rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] leading-none font-bold text-[var(--text-primary)] tabular-nums">
                      {groupBadge}
                    </span>
                  )}
                  <ChevronIcon
                    direction={isExpanded ? "up" : "down"}
                    size={14}
                    className="shrink-0 text-[var(--text-muted)]"
                  />
                </button>

                {isExpanded && (
                  <ul className="sidebar-tree-list mt-0.5 space-y-0.5 pb-1">
                    {group.items.map((item) => {
                      if (!item.href) return null;
                      const isActive = isNavItemActive(pathname, item.href);

                      return (
                        <li key={item.id} className="sidebar-tree-item">
                          <Link
                            href={item.href}
                            aria-current={isActive ? "page" : undefined}
                            className={`flex min-h-11 items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13px] transition-colors ${
                              isActive
                                ? "bg-[var(--bg-subtle)] font-bold text-[var(--brand-primary)]"
                                : "font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/75 hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <WorkspaceIcon
                              name={item.icon}
                              size={15}
                              className="shrink-0"
                            />
                            <span className="min-w-0 truncate">{item.label}</span>
                            {renderItemBadge(item.id)}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <div className="workspace-ambient flex min-h-dvh bg-[var(--bg-canvas)]">
      {/* Mobile Slide-In Navigation Drawer */}
      <dialog
        ref={mobileDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-label="Menu navigasi workspace"
        onClose={() => setMobileMenuOpen(false)}
        className="workspace-dialog workspace-drawer-dialog border-r border-[var(--border-default)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3.5">
          <BrandWordmark compact branding={branding} />
          <button
            type="button"
            onClick={() => void closeTopLayerDialog(mobileDialogRef.current)}
            aria-label="Tutup menu"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <WorkspaceIcon name="close" size={16} />
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3.5 py-4">
          {renderExpandedNavigation()}

          <div className="mt-6 space-y-3 border-t border-[var(--border-default)] pt-4">
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      syncMode === "offline"
                        ? "var(--status-danger-ink)"
                        : "var(--status-ok-ink)",
                  }}
                />
                <span>{syncStatusLabel}</span>
              </div>
              {lastSyncedAt && (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Terakhir dimuat {lastSyncedAt}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-default)] px-3 py-2.5">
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
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--status-danger-ink)] hover:text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <WorkspaceIcon name="logout" size={16} />
              </button>
            </div>
          </div>
        </div>
      </dialog>

      {/* Desktop Collapsible Left Sidebar (active when navLayout === "sidebar") */}
      {!isTopMode && (
        <aside
          ref={sidebarRef}
          aria-label="Sidebar navigasi workspace"
          className={`relative z-40 hidden shrink-0 p-3 pr-0 transition-[width] duration-250 ease-out lg:block ${
            isCollapsed ? "w-[88px]" : "w-[280px]"
          }`}
        >
          <div
            className={`sidebar-shell-surface sticky top-3 flex h-[calc(100dvh-1.5rem)] flex-col justify-between rounded-[22px] ${
              isCollapsed ? "overflow-visible px-2.5 py-4" : "overflow-hidden px-3.5 py-4"
            }`}
          >
            <div className="flex flex-col">
              {isCollapsed ? (
                <div className="flex flex-col items-center gap-1 pb-2.5">
                  <Link
                    href="/dashboard"
                    aria-label={`${branding.workspace_name} Home`}
                    title={branding.workspace_name}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl transition-transform hover:scale-[1.03]"
                  >
                    {logoUrl ? (
                      <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-default)] bg-white p-1 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={logoUrl}
                          alt={`Logo ${branding.workspace_name}`}
                          width={32}
                          height={32}
                          fetchPriority="high"
                          className="h-full w-full object-contain"
                        />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--hero-bg)] font-editorial text-sm font-bold tracking-wide text-[var(--brand-gold)]"
                      >
                        {monogram}
                      </span>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Buka sidebar penuh"
                    title="Buka sidebar"
                    className="group inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 transition-colors group-hover:border-[var(--brand-primary)] group-hover:bg-[var(--bg-subtle)]">
                      <ChevronIcon direction="right" size={12} />
                    </span>
                  </button>

                  <div
                    aria-hidden="true"
                    className="mt-0.5 h-px w-8 bg-[var(--border-default)]"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3.5">
                  <Link
                    href="/dashboard"
                    className="min-w-0 flex-1 rounded-xl transition-opacity hover:opacity-90"
                  >
                    <BrandWordmark compact branding={branding} />
                  </Link>

                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Lipat sidebar ke rail ikon"
                    title="Lipat sidebar"
                    className="group inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 transition-colors group-hover:border-[var(--brand-primary)] group-hover:bg-[var(--bg-subtle)]">
                      <ChevronIcon direction="left" size={12} />
                    </span>
                  </button>
                </div>
              )}

              {isCollapsed ? (
                <nav
                  aria-label="Navigasi rail ikon workspace"
                  className="mt-2 flex flex-col items-center gap-1.5"
                >
                  {dashboardItem?.href && (
                    <div
                      className="relative"
                      onMouseEnter={() => openFlyout("home")}
                      onMouseLeave={scheduleFlyoutClose}
                    >
                      <Link
                        href={dashboardItem.href}
                        aria-label="Home"
                        aria-current={isDashboardActive ? "page" : undefined}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-[14px] transition-all ${
                          isDashboardActive
                            ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-[0_8px_18px_-5px_rgba(29,66,79,0.5)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <WorkspaceIcon name="dashboard" size={18} />
                      </Link>

                      {activeFlyoutId === "home" && (
                        <div
                          role="tooltip"
                          className="sidebar-flyout-enter pointer-events-none absolute top-1/2 left-[calc(100%+14px)] z-50 -translate-y-1/2 rounded-lg bg-[var(--hero-bg)] px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-[var(--hero-ink)] shadow-lg"
                        >
                          Home
                        </div>
                      )}
                    </div>
                  )}

                  {groups.map((group) => {
                    const hasActiveChild = group.items.some((item) =>
                      isNavItemActive(pathname, item.href)
                    );
                    const isOpenFlyout = activeFlyoutId === group.id;
                    const showAttentionDot =
                      (group.id === "qc" && counts.pendingApprovals > 0) ||
                      (group.id === "sistem" && counts.unreadNotifications > 0);

                    return (
                      <div
                        key={group.id}
                        className="relative"
                        onMouseEnter={() => openFlyout(group.id)}
                        onMouseLeave={scheduleFlyoutClose}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveFlyoutId((prev) =>
                              prev === group.id ? null : group.id
                            )
                          }
                          aria-label={`Menu ${group.label}`}
                          aria-expanded={isOpenFlyout}
                          aria-haspopup="menu"
                          className={`relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[14px] transition-all ${
                            hasActiveChild
                              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-[0_8px_18px_-5px_rgba(29,66,79,0.5)]"
                              : isOpenFlyout
                                ? "bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                                : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <WorkspaceIcon name={group.icon} size={18} />
                          {showAttentionDot && (
                            <span
                              aria-hidden="true"
                              className={`absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-[var(--bg-surface)] ${
                                group.id === "qc"
                                  ? "bg-[var(--brand-gold)]"
                                  : "bg-[var(--status-danger-ink)]"
                              }`}
                            />
                          )}
                        </button>

                        {isOpenFlyout && (
                          <div
                            role="menu"
                            aria-label={`Submenu ${group.label}`}
                            onMouseEnter={() => openFlyout(group.id)}
                            onMouseLeave={scheduleFlyoutClose}
                            className="sidebar-flyout-enter absolute top-0 left-[calc(100%+14px)] z-50 w-60"
                          >
                            <div className="mb-1.5 inline-flex items-center rounded-lg bg-[var(--hero-bg)] px-2.5 py-1 text-xs font-bold text-[var(--hero-ink)] shadow-md">
                              {group.label}
                            </div>

                            <div className="rounded-[18px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[0_22px_50px_-14px_rgba(15,31,37,0.28)]">
                              <ul className="sidebar-tree-list space-y-0.5">
                                {group.items.map((item) => {
                                  if (!item.href) return null;
                                  const isActive = isNavItemActive(
                                    pathname,
                                    item.href
                                  );

                                  return (
                                    <li
                                      key={item.id}
                                      className="sidebar-tree-item"
                                    >
                                      <Link
                                        href={item.href}
                                        role="menuitem"
                                        onClick={() => setActiveFlyoutId(null)}
                                        className={`flex min-h-11 items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13px] transition-colors ${
                                          isActive
                                            ? "bg-[var(--bg-subtle)] font-bold text-[var(--brand-primary)]"
                                            : "font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                                        }`}
                                      >
                                        <WorkspaceIcon
                                          name={item.icon}
                                          size={15}
                                          className="shrink-0"
                                        />
                                        <span className="min-w-0 truncate">
                                          {item.label}
                                        </span>
                                        {renderItemBadge(item.id)}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </nav>
              ) : (
                <div
                  data-lenis-prevent
                  className="mt-3 max-h-[calc(100dvh-15.5rem)] overflow-y-auto pr-0.5"
                >
                  {renderExpandedNavigation()}
                </div>
              )}
            </div>

            {isCollapsed ? (
              <div
                className="relative flex justify-center pt-3"
                onMouseEnter={() => openFlyout("sync")}
                onMouseLeave={scheduleFlyoutClose}
              >
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  aria-label={`${syncStatusLabel}. Klik untuk menyegarkan data.`}
                  className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <WorkspaceIcon
                    name="refresh"
                    size={16}
                    className={isRefreshing ? "animate-spin" : undefined}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 bottom-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-surface)]"
                    style={{
                      backgroundColor:
                        syncMode === "offline"
                          ? "var(--status-danger-ink)"
                          : "var(--status-ok-ink)",
                    }}
                  />
                </button>

                {activeFlyoutId === "sync" && (
                  <div
                    role="tooltip"
                    className="sidebar-flyout-enter pointer-events-none absolute bottom-0 left-[calc(100%+14px)] z-50 w-56 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs shadow-xl"
                  >
                    <p className="font-bold text-[var(--text-primary)]">
                      {syncStatusLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {lastSyncedAt
                        ? `Terakhir dimuat ${lastSyncedAt}`
                        : "Klik untuk menyegarkan data."}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 border-t border-[var(--border-default)] pt-3.5">
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)]/80 px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            syncMode === "offline"
                              ? "var(--status-danger-ink)"
                              : "var(--status-ok-ink)",
                        }}
                      />
                      <span className="truncate">{syncStatusLabel}</span>
                    </div>
                    {lastSyncedAt && (
                      <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        Terakhir dimuat {lastSyncedAt}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    disabled={isRefreshing}
                    aria-label="Muat ulang data workspace"
                    title="Muat ulang data"
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <WorkspaceIcon
                      name="refresh"
                      size={15}
                      className={isRefreshing ? "animate-spin" : undefined}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Main Column: Dynamic Topbar + Page Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`topbar-glass sticky top-0 z-30 ${
            isTopMode ? "border-b border-[var(--border-default)]/70" : ""
          }`}
        >
          <div
            className={`flex h-[76px] w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 ${
              isTopMode ? "mx-auto max-w-[1440px]" : "max-w-[1600px]"
            }`}
          >
            {/* Left: Mobile Drawer Button + Brand (Top Mode) or Breadcrumb (Sidebar Mode) */}
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_2px_10px_rgba(20,40,47,0.05)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              >
                <WorkspaceIcon name="menu" size={18} />
              </button>

              {isTopMode ? (
                <Link
                  href="/dashboard"
                  className="min-w-0 shrink-0 rounded-xl py-1 pr-1 transition-opacity hover:opacity-90"
                >
                  <BrandWordmark compact branding={branding} />
                </Link>
              ) : (
                <p className="truncate text-xs font-medium text-[var(--text-muted)] sm:text-sm">
                  <span className="hidden sm:inline">
                    {branding.workspace_name} /{" "}
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {getPageBreadcrumb(pathname)}
                  </span>
                </p>
              )}
            </div>

            {/* Center: Floating Glass Pill Navigation (Desktop Top Mode only) */}
            {isTopMode && (
              <nav
                aria-label="Navigasi utama workspace"
                className="bento-pill-bar hidden items-center gap-1 rounded-full p-1 lg:flex"
              >
                {primaryTopNavItems.map((item) => {
                  if (!item.href) return null;
                  const isActive = isNavItemActive(pathname, item.href);
                  const pillLabel = TOP_PILL_LABELS[item.id] ?? item.label;

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-all ${
                        isActive
                          ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-[0_6px_16px_rgba(29,66,79,0.22)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span>{pillLabel}</span>
                      {renderTopPillBadge(item.id, isActive)}
                    </Link>
                  );
                })}
              </nav>
            )}

            {/* Right: Floating Utility Pill (Layout Switcher, Theme, Notifications, Refresh, Profile) */}
            <div className="bento-pill-bar flex shrink-0 items-center gap-1 rounded-full p-1">
              {/* 1-click Dynamic Navbar Position Switcher (Desktop) */}
              <button
                type="button"
                onClick={() => switchNavLayout(isTopMode ? "sidebar" : "top")}
                aria-label={
                  isTopMode
                    ? "Pindah navigasi ke sidebar kiri"
                    : "Pindah navigasi ke atas"
                }
                title={
                  isTopMode
                    ? "Pindah ke Sidebar Kiri"
                    : "Pindah ke Navigasi Atas"
                }
                className="hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:inline-flex"
              >
                <LayoutModeIcon target={isTopMode ? "sidebar" : "top"} />
              </button>

              <ThemeToggleButton iconOnly />

              <Link
                href="/notifications"
                aria-label={
                  counts.unreadNotifications > 0
                    ? `Notifikasi (${counts.unreadNotifications} belum dibaca)`
                    : "Notifikasi"
                }
                title="Notifikasi"
                className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
                  isNotificationsActive
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                    : "border-transparent bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <WorkspaceIcon name="notifications" size={17} />
                {counts.unreadNotifications > 0 && (
                  <span className="absolute top-0.5 right-0.5 inline-flex min-h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[var(--status-danger-ink)] px-1 text-[10px] leading-none font-bold text-white ring-2 ring-[var(--bg-surface)] tabular-nums">
                    {counts.unreadNotifications > 99
                      ? "99+"
                      : counts.unreadNotifications}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                aria-label="Muat ulang data workspace"
                title="Muat ulang data"
                className="hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60 sm:inline-flex"
              >
                <WorkspaceIcon
                  name="refresh"
                  size={16}
                  className={isRefreshing ? "animate-spin" : undefined}
                />
              </button>

              {/* Profile Dropdown Menu */}
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  aria-label={`Menu profil ${profile.full_name}`}
                  className={`inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full pr-2.5 pl-1 transition-colors hover:bg-[var(--bg-subtle)] ${
                    profileMenuOpen ? "bg-[var(--bg-subtle)]" : ""
                  }`}
                >
                  <AvatarChip
                    name={profile.full_name}
                    avatarUrl={profile.avatar_url}
                    size="sm"
                  />
                  {isTopMode && (
                    <span className="hidden max-w-[88px] truncate text-xs font-bold text-[var(--text-primary)] xl:inline">
                      {firstName}
                    </span>
                  )}
                  <ChevronIcon
                    direction={profileMenuOpen ? "up" : "down"}
                    size={13}
                    className="text-[var(--text-muted)]"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Menu akun pengguna"
                    className="popover-menu-enter absolute right-0 mt-3 w-72 rounded-[20px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[0_22px_50px_-14px_rgba(15,31,37,0.24)]"
                  >
                    <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-subtle)] px-3 py-3">
                      <AvatarChip
                        name={profile.full_name}
                        avatarUrl={profile.avatar_url}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {profile.full_name}
                        </p>
                        <p className="truncate text-xs font-medium text-[var(--text-muted)]">
                          {ROLE_LABELS[profile.role]}
                        </p>
                      </div>
                    </div>

                    {/* Segmented Navbar Position Toggle (Desktop) */}
                    <div className="mt-2 hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 p-1.5 lg:block">
                      <p className="px-1.5 pb-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                        Posisi Navigasi
                      </p>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => switchNavLayout("sidebar")}
                          aria-pressed={!isTopMode}
                          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                            !isTopMode
                              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-xs"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <LayoutModeIcon target="sidebar" />
                          <span>Samping</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => switchNavLayout("top")}
                          aria-pressed={isTopMode}
                          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                            isTopMode
                              ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)] shadow-xs"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <LayoutModeIcon target="top" />
                          <span>Atas</span>
                        </button>
                      </div>
                    </div>

                    {/* Realtime Sync strip (shown in Top Mode where sidebar footer is hidden) */}
                    {isTopMode && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px]">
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
                          <span>{syncStatusLabel}</span>
                        </div>
                        {lastSyncedAt && (
                          <span className="shrink-0 text-[var(--text-muted)]">
                            {lastSyncedAt}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Menu links */}
                    <div className="mt-1.5 space-y-0.5">
                      {isTopMode ? (
                        secondaryTopNavItems.map((item) => {
                          if (!item.href) return null;
                          const isActive = isNavItemActive(pathname, item.href);
                          return (
                            <Link
                              key={item.id}
                              href={item.href}
                              role="menuitem"
                              onClick={() => setProfileMenuOpen(false)}
                              className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                                isActive
                                  ? "bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                                  : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                              }`}
                            >
                              <WorkspaceIcon name={item.icon} size={15} />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })
                      ) : (
                        <>
                          <Link
                            href="/settings"
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                          >
                            <WorkspaceIcon name="settings" size={15} />
                            <span>Pengaturan Profil</span>
                          </Link>
                          <Link
                            href="/notifications"
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                          >
                            <WorkspaceIcon name="notifications" size={15} />
                            <span>Notifikasi</span>
                            {renderItemBadge("notifications")}
                          </Link>
                          <Link
                            href="/activity"
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                          >
                            <WorkspaceIcon name="activity" size={15} />
                            <span>Riwayat Aktivitas</span>
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="mt-1.5 border-t border-[var(--border-default)] pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        disabled={signingOut}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--status-danger-ink)] transition-colors hover:bg-[var(--status-danger-bg)] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <WorkspaceIcon name="logout" size={15} />
                        <span>
                          {signingOut ? "Keluar..." : "Keluar dari workspace"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main
          className={`w-full flex-1 px-4 pb-8 sm:px-6 lg:px-8 ${
            isTopMode
              ? "mx-auto max-w-[1440px] pt-4"
              : "max-w-[1600px] pt-2"
          }`}
        >
          {children}
        </main>
      </div>

      <WorkspaceToastRegion />
    </div>
  );
}
