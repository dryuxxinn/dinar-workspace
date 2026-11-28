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
  | "notifications"
  | "settings";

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
  // TODO: Enable when P2 Timeline module is implemented
  {
    id: "timeline",
    label: "Timeline",
    href: null,
    icon: "timeline",
    comingSoon: true,
  },
  // TODO: Enable when P2 Template Brief module is implemented
  {
    id: "templates",
    label: "Template brief",
    href: null,
    icon: "templates",
    comingSoon: true,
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
] as const;

export function getVisibleNavItems(role: UserRole): NavItemConfig[] {
  return WORKSPACE_NAV_ITEMS.filter((item) => !item.headOnly || role === "head_of_media");
}
