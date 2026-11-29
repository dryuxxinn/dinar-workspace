import type { TaskStatus } from "@/types/database.types";

export type DeadlineIndicatorKind =
  | "completed"
  | "cancelled"
  | "none"
  | "overdue"
  | "red"
  | "yellow"
  | "green";

export interface DeadlineIndicator {
  kind: DeadlineIndicatorKind;
  label: string;
  detail: string;
  daysRemaining: number | null;
}

const MS_PER_DAY = 86_400_000;

/**
 * Computes the visual "Batas waktu" indicator:
 * - completed: Ceklis hijau (selesai dikerjakan)
 * - overdue: Tanda X merah (melewati deadline)
 * - red: <= 1 hari menuju deadline
 * - yellow: 2 sampai 7 hari menuju deadline (termasuk batas 3 hari)
 * - green: > 7 hari (di atas 1 minggu menuju deadline)
 */
export function getDeadlineIndicator(
  dueDate: string | null,
  status: TaskStatus,
  now: Date = new Date()
): DeadlineIndicator {
  if (status === "completed") {
    return {
      kind: "completed",
      label: "Selesai",
      detail: "Selesai dikerjakan",
      daysRemaining: null,
    };
  }

  if (status === "cancelled") {
    return {
      kind: "cancelled",
      label: "Dibatalkan",
      detail: "Tugas dibatalkan",
      daysRemaining: null,
    };
  }

  if (!dueDate) {
    return {
      kind: "none",
      label: "Belum diatur",
      detail: "Deadline belum ditentukan",
      daysRemaining: null,
    };
  }

  const dueMs = new Date(dueDate).getTime();
  if (Number.isNaN(dueMs)) {
    return {
      kind: "none",
      label: "Belum diatur",
      detail: "Format deadline tidak valid",
      daysRemaining: null,
    };
  }

  const diffMs = dueMs - now.getTime();
  if (diffMs < 0) {
    const daysLate = Math.max(1, Math.floor(Math.abs(diffMs) / MS_PER_DAY));
    return {
      kind: "overdue",
      label: "Lewat deadline",
      detail: `Melewati deadline (${daysLate} hari lalu)`,
      daysRemaining: -daysLate,
    };
  }

  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  if (daysRemaining <= 1) {
    return {
      kind: "red",
      label: diffMs < 12 * 3_600_000 ? "Hari ini" : "1 hari lagi",
      detail: "1 hari menuju deadline",
      daysRemaining,
    };
  }

  if (daysRemaining <= 7) {
    return {
      kind: "yellow",
      label: `${daysRemaining} hari lagi`,
      detail:
        daysRemaining <= 3
          ? "3 hari menuju deadline"
          : `${daysRemaining} hari menuju deadline`,
      daysRemaining,
    };
  }

  return {
    kind: "green",
    label: `${daysRemaining} hari lagi`,
    detail: "Masih di atas 1 minggu menuju deadline",
    daysRemaining,
  };
}
