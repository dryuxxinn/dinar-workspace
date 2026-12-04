import type { TaskStatus } from "@/types/database.types";

const AVATAR_TONES = [
  "#5d7280", // slate blue-grey (Hans)
  "#8e7f5e", // deep warm khaki (Alel)
  "#4c7c66", // sage green (Salas)
  "#786796", // muted lavender (Salwa)
  "#a35d4f", // terracotta (Ara)
  "#1d424f", // petrol teal (DinarKR)
] as const;

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Belum diatur";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Belum diatur";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "Belum diatur";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Belum diatur";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function isTaskOverdue(
  dueDate: string | null | undefined,
  status: TaskStatus,
  now: Date = new Date(),
  submittedAt?: string | null
): boolean {
  if (
    !dueDate ||
    status === "completed" ||
    status === "cancelled" ||
    status === "revision"
  ) {
    return false;
  }
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;

  if (submittedAt) {
    const submitted = new Date(submittedAt);
    if (!Number.isNaN(submitted.getTime()) && submitted.getTime() <= due.getTime()) {
      return false;
    }
  }

  return due.getTime() < now.getTime();
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
