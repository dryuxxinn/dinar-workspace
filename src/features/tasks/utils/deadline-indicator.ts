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
  /** Optional concise note for completed tasks (e.g. "2 jam lebih cepat", "1 hari lebih cepat"). */
  completionNote?: string | null;
  daysRemaining: number | null;
}

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

function formatDurationDelta(absMs: number): { short: string; full: string } {
  const totalMinutes = Math.max(1, Math.round(absMs / MS_PER_MINUTE));
  if (totalMinutes < 60) {
    return {
      short: `${totalMinutes} menit`,
      full: `${totalMinutes} menit`,
    };
  }

  const totalHours = Math.floor(absMs / MS_PER_HOUR);
  if (totalHours < 24) {
    const remMinutes = Math.floor((absMs % MS_PER_HOUR) / MS_PER_MINUTE);
    return {
      short: `${totalHours} jam`,
      full:
        remMinutes >= 10
          ? `${totalHours} jam ${remMinutes} menit`
          : `${totalHours} jam`,
    };
  }

  const days = Math.floor(absMs / MS_PER_DAY);
  const remHours = Math.floor((absMs % MS_PER_DAY) / MS_PER_HOUR);
  return {
    short: `${days} hari`,
    full: remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`,
  };
}

/**
 * Computes the visual "Batas waktu" indicator:
 * - completed: Ceklis hijau (+ early completion delta when completed before due_date)
 * - overdue: Tanda X merah (melewati deadline)
 * - red: <= 1 hari menuju deadline
 * - yellow: 2 sampai 7 hari menuju deadline (termasuk batas 3 hari)
 * - green: > 7 hari (di atas 1 minggu menuju deadline)
 */
export function getDeadlineIndicator(
  dueDate: string | null,
  status: TaskStatus,
  now: Date = new Date(),
  completedAt?: string | null,
  submittedAt?: string | null
): DeadlineIndicator {
  if (status === "completed") {
    const deliveryRef = submittedAt ?? completedAt;
    if (dueDate && deliveryRef) {
      const dueMs = new Date(dueDate).getTime();
      const deliveredMs = new Date(deliveryRef).getTime();

      if (!Number.isNaN(dueMs) && !Number.isNaN(deliveredMs)) {
        const earlyMs = dueMs - deliveredMs;

        if (earlyMs >= MS_PER_MINUTE) {
          const delta = formatDurationDelta(earlyMs);
          return {
            kind: "completed",
            label: "Selesai",
            completionNote: `${delta.short} lebih cepat`,
            detail: `Draft dikirim ${delta.full} lebih cepat dari deadline`,
            daysRemaining: null,
          };
        }

        if (earlyMs > -MS_PER_MINUTE) {
          return {
            kind: "completed",
            label: "Selesai",
            completionNote: "Tepat waktu",
            detail: "Draft dikirim tepat waktu sesuai deadline",
            daysRemaining: null,
          };
        }

        const lateDelta = formatDurationDelta(Math.abs(earlyMs));
        return {
          kind: "completed",
          label: "Selesai",
          completionNote: `Terlambat ${lateDelta.short}`,
          detail: `Melewati deadline (${lateDelta.full})`,
          daysRemaining: null,
        };
      }
    }

    return {
      kind: "completed",
      label: "Selesai",
      completionNote: null,
      detail: "Selesai dikerjakan",
      daysRemaining: null,
    };
  }

  if (status === "cancelled") {
    return {
      kind: "cancelled",
      label: "Dibatalkan",
      completionNote: null,
      detail: "Tugas dibatalkan",
      daysRemaining: null,
    };
  }

  if (status === "revision") {
    return {
      kind: "none",
      label: "Tahap revisi",
      completionNote: null,
      detail: "Revisi tidak dibatasi deadline",
      daysRemaining: null,
    };
  }

  if (!dueDate) {
    return {
      kind: "none",
      label: "Belum diatur",
      completionNote: null,
      detail: "Deadline belum ditentukan",
      daysRemaining: null,
    };
  }

  const dueMs = new Date(dueDate).getTime();
  if (Number.isNaN(dueMs)) {
    return {
      kind: "none",
      label: "Belum diatur",
      completionNote: null,
      detail: "Format deadline tidak valid",
      daysRemaining: null,
    };
  }

  if (submittedAt) {
    const submittedMs = new Date(submittedAt).getTime();
    if (!Number.isNaN(submittedMs) && submittedMs <= dueMs) {
      return {
        kind: "green",
        label: "Draft tepat waktu",
        completionNote: null,
        detail: "Draft sudah dikirim sebelum deadline",
        daysRemaining: null,
      };
    }
  }

  const diffMs = dueMs - now.getTime();
  if (diffMs < 0) {
    const daysLate = Math.max(1, Math.floor(Math.abs(diffMs) / MS_PER_DAY));
    return {
      kind: "overdue",
      label: "Lewat deadline",
      completionNote: null,
      detail: `Melewati deadline (${daysLate} hari lalu)`,
      daysRemaining: -daysLate,
    };
  }

  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  if (daysRemaining <= 1) {
    return {
      kind: "red",
      label: diffMs < 12 * MS_PER_HOUR ? "Hari ini" : "1 hari lagi",
      completionNote: null,
      detail: "1 hari menuju deadline",
      daysRemaining,
    };
  }

  if (daysRemaining <= 7) {
    return {
      kind: "yellow",
      label: `${daysRemaining} hari lagi`,
      completionNote: null,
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
    completionNote: null,
    detail: "Masih di atas 1 minggu menuju deadline",
    daysRemaining,
  };
}
