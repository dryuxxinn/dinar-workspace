import type { TaskStatus } from "@/types/database.types";

export type TimelinePhaseId =
  | "persiapan"
  | "produksi"
  | "pascaproduksi"
  | "publikasi"
  | "selesai";

export interface TimelinePhaseConfig {
  id: TimelinePhaseId;
  label: string;
  description: string;
  statuses: readonly TaskStatus[];
}

export const TIMELINE_PHASES: readonly TimelinePhaseConfig[] = [
  {
    id: "persiapan",
    label: "Persiapan",
    description: "Brief awal, rundown, dan persiapan aset sebelum eksekusi.",
    statuses: ["brief"],
  },
  {
    id: "produksi",
    label: "Produksi",
    description: "Sedang dikerjakan tim kreatif atau dalam tahap perbaikan revisi.",
    statuses: ["in_production", "revision"],
  },
  {
    id: "pascaproduksi",
    label: "Pascaproduksi",
    description: "Menunggu pemeriksaan QC, review management, dan persetujuan akhir.",
    statuses: ["in_review", "management_review", "approved"],
  },
  {
    id: "publikasi",
    label: "Publikasi",
    description: "Materi final siap tayang sesuai jadwal publikasi.",
    statuses: ["ready_to_publish"],
  },
  {
    id: "selesai",
    label: "Selesai",
    description: "Materi telah dipublikasikan dan arsip akhir selesai.",
    statuses: ["completed"],
  },
] as const;

export function getTimelinePhaseForStatus(
  status: TaskStatus
): TimelinePhaseId | null {
  for (const phase of TIMELINE_PHASES) {
    if (phase.statuses.includes(status)) {
      return phase.id;
    }
  }
  return null;
}

export function groupTasksByTimelinePhase<T extends { status: TaskStatus }>(
  tasks: readonly T[]
): Array<TimelinePhaseConfig & { items: T[] }> {
  const buckets = new Map<TimelinePhaseId, T[]>();
  for (const phase of TIMELINE_PHASES) {
    buckets.set(phase.id, []);
  }

  for (const task of tasks) {
    const phaseId = getTimelinePhaseForStatus(task.status);
    if (phaseId) {
      buckets.get(phaseId)?.push(task);
    }
  }

  return TIMELINE_PHASES.map((phase) => ({
    ...phase,
    items: buckets.get(phase.id) ?? [],
  }));
}
