import type { UserRole } from "@/types/database.types";

export type NavIconName =
  | "dashboard"
  | "tasks"
  | "projects"
  | "calendar"
  | "approvals"
  | "team"
  | "timeline"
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
    label: "Ringkasan",
    href: "/dashboard",
    icon: "dashboard",
  },
  {
    id: "tasks",
    label: "Board produksi",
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
    id: "calendar",
    label: "Kalender",
    href: "/calendar",
    icon: "calendar",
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
    label: "Tim & beban kerja",
    href: "/team",
    icon: "team",
  },
  {
    id: "timeline",
    label: "Timeline",
    href: "/timeline",
    icon: "timeline",
  },
  {
    id: "templates",
    label: "Template brief",
    href: "/templates",
    icon: "templates",
  },
  {
    id: "checklists",
    label: "Checklist tim",
    href: "/checklists",
    icon: "checklists",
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
