import type { UserRole } from "@/types/database.types";

export type NavIconName =
  | "dashboard"
  | "tasks"
  | "projects"
  | "calendar"
  | "approvals"
  | "team"
  | "timeline"
  | "assets"
  | "templates"
  | "checklists"
  | "activity"
  | "notifications"
  | "settings"
  | "api";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string | null;
  icon: NavIconName;
  comingSoon?: boolean;
  headOnly?: boolean;
}

export const WORKSPACE_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "dashboard",
    label: "Home",
    href: "/dashboard",
    icon: "dashboard",
  },
  {
    id: "tasks",
    label: "Tugas produksi",
    href: "/tasks",
    icon: "tasks",
  },
  {
    id: "projects",
    label: "Proyek & campaign",
    href: "/projects",
    icon: "projects",
  },
  {
    id: "timeline",
    label: "Timeline & Kalender",
    href: "/timeline",
    icon: "timeline",
  },
  {
    id: "assets",
    label: "Asset",
    href: "/assets",
    icon: "assets",
  },
  {
    id: "approvals",
    label: "Approval & QC",
    href: "/approvals",
    icon: "approvals",
    headOnly: true,
  },
  {
    id: "team",
    label: "Tim & load kerja",
    href: "/team",
    icon: "team",
  },
  {
    id: "templates",
    label: "Template brief",
    href: "/templates",
    icon: "templates",
    headOnly: true,
  },
  {
    id: "activity",
    label: "Riwayat aktivitas",
    href: "/activity",
    icon: "activity",
  },
  {
    id: "notifications",
    label: "Notifikasi",
    href: "/notifications",
    icon: "notifications",
  },
  {
    id: "settings",
    label: "Pengaturan",
    href: "/settings",
    icon: "settings",
  },
  {
    id: "api-docs",
    label: "API Docs (Swagger)",
    href: "/api-docs",
    icon: "api",
    headOnly: true,
  },
] as const;

export function getVisibleNavItems(role: UserRole): NavItemConfig[] {
  return WORKSPACE_NAV_ITEMS.filter((item) => !item.headOnly || role === "head_of_media");
}
