import type { NavIconName } from "@/config/navigation";

export type WorkspaceIconName =
  | NavIconName
  | "plus"
  | "refresh"
  | "sun"
  | "moon"
  | "menu"
  | "close"
  | "logout"
  | "external"
  | "check"
  | "alert";

interface WorkspaceIconProps {
  name: WorkspaceIconName;
  size?: number;
  className?: string;
}

export function WorkspaceIcon({
  name,
  size = 18,
  className,
}: WorkspaceIconProps) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "square" as const,
    strokeLinejoin: "miter" as const,
    "aria-hidden": true as const,
    className,
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="6" height="6" />
          <rect x="11.5" y="2.5" width="6" height="6" />
          <rect x="2.5" y="11.5" width="6" height="6" />
          <rect x="11.5" y="11.5" width="6" height="6" />
        </svg>
      );
    case "tasks":
      return (
        <svg {...props}>
          <rect x="3" y="2.5" width="14" height="15" />
          <line x1="6.5" y1="7" x2="13.5" y2="7" />
          <line x1="6.5" y1="10.5" x2="13.5" y2="10.5" />
          <line x1="6.5" y1="14" x2="10.5" y2="14" />
        </svg>
      );
    case "projects":
      return (
        <svg {...props}>
          <path d="M2.5 5.5h5l1.5 2h8.5v9h-15z" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...props}>
          <rect x="2.5" y="4" width="15" height="13.5" />
          <line x1="2.5" y1="8.5" x2="17.5" y2="8.5" />
          <line x1="6.5" y1="2" x2="6.5" y2="5.5" />
          <line x1="13.5" y1="2" x2="13.5" y2="5.5" />
        </svg>
      );
    case "approvals":
      return (
        <svg {...props}>
          <path d="M10 2.5L16.5 5v5c0 3.7-2.8 6.4-6.5 7.5C6.3 16.4 3.5 13.7 3.5 10V5L10 2.5z" />
          <polyline points="7,10.2 9.2,12.4 13.3,8.1" />
        </svg>
      );
    case "team":
      return (
        <svg {...props}>
          <circle cx="7.5" cy="7" r="2.7" />
          <path d="M2.8 16.5c0-2.6 2.1-4.3 4.7-4.3s4.7 1.7 4.7 4.3" />
          <circle cx="14" cy="7.5" r="2" />
          <path d="M13 12.4c2.1.2 4.2 1.5 4.2 4.1" />
        </svg>
      );
    case "timeline":
      return (
        <svg {...props}>
          <line x1="3" y1="5.5" x2="11" y2="5.5" />
          <line x1="7" y1="10" x2="17" y2="10" />
          <line x1="4.5" y1="14.5" x2="13.5" y2="14.5" />
        </svg>
      );
    case "assets":
      return (
        <svg {...props}>
          <rect x="2.5" y="3.5" width="15" height="4.5" />
          <path d="M3.5 8v8.5h13V8" />
          <line x1="8" y1="11.5" x2="12" y2="11.5" />
        </svg>
      );
    case "templates":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="14" height="5" />
          <rect x="3" y="10.5" width="6" height="6.5" />
          <rect x="11" y="10.5" width="6" height="6.5" />
        </svg>
      );
    case "checklists":
      return (
        <svg {...props}>
          <polyline points="3,6 5,8 8,4.5" />
          <line x1="10.5" y1="6.5" x2="17" y2="6.5" />
          <polyline points="3,11.5 5,13.5 8,10" />
          <line x1="10.5" y1="12" x2="17" y2="12" />
          <rect x="3.2" y="15" width="3.6" height="3.2" />
          <line x1="10.5" y1="16.5" x2="17" y2="16.5" />
        </svg>
      );
    case "activity":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="7" />
          <polyline points="10,6 10,10.2 13,12" />
        </svg>
      );
    case "notifications":
      return (
        <svg {...props}>
          <path d="M10 3a4.5 4.5 0 0 0-4.5 4.5v3.2L4 13.5h12l-1.5-2.8V7.5A4.5 4.5 0 0 0 10 3z" />
          <path d="M8.2 15.8a2 2 0 0 0 3.6 0" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="2.8" />
          <path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M15.3 4.7l-1.6 1.6M6.3 13.7l-1.6 1.6" />
        </svg>
      );
    case "api":
      return (
        <svg {...props}>
          <polyline points="7,6 3,10 7,14" />
          <polyline points="13,6 17,10 13,14" />
          <line x1="11.5" y1="4.5" x2="8.5" y2="15.5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...props}>
          <line x1="10" y1="4" x2="10" y2="16" />
          <line x1="4" y1="10" x2="16" y2="10" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...props}>
          <path d="M16 10a6 6 0 1 1-1.6-4.1" />
          <polyline points="16,3.5 16,6.8 12.7,6.8" />
        </svg>
      );
    case "sun":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" />
        </svg>
      );
    case "moon":
      return (
        <svg {...props}>
          <path d="M15.5 12.2A6.2 6.2 0 0 1 7.8 4.5a6.2 6.2 0 1 0 7.7 7.7z" />
        </svg>
      );
    case "menu":
      return (
        <svg {...props}>
          <line x1="3" y1="5.5" x2="17" y2="5.5" />
          <line x1="3" y1="10" x2="17" y2="10" />
          <line x1="3" y1="14.5" x2="17" y2="14.5" />
        </svg>
      );
    case "close":
      return (
        <svg {...props}>
          <line x1="4.5" y1="4.5" x2="15.5" y2="15.5" />
          <line x1="15.5" y1="4.5" x2="4.5" y2="15.5" />
        </svg>
      );
    case "logout":
      return (
        <svg {...props}>
          <path d="M8.5 3.5H4v13h4.5" />
          <line x1="8" y1="10" x2="16.5" y2="10" />
          <polyline points="13.2,6.8 16.5,10 13.2,13.2" />
        </svg>
      );
    case "external":
      return (
        <svg {...props}>
          <path d="M11 3.5h5.5V9" />
          <line x1="9.5" y1="10.5" x2="16.5" y2="3.5" />
          <path d="M14.5 12v4.5h-11v-11H8" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <polyline points="4,10.5 8,14.5 16,6" />
        </svg>
      );
    case "alert":
      return (
        <svg {...props}>
          <polygon points="10,3 17.5,16.5 2.5,16.5" />
          <line x1="10" y1="8.2" x2="10" y2="12" />
          <circle cx="10" cy="14.4" r="0.6" fill="currentColor" />
        </svg>
      );
  }
}
