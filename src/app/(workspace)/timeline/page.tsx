import type { Metadata } from "next";
import { getTimelineData } from "@/features/timeline";
import { TimelineClient } from "@/features/timeline/components/timeline-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Timeline & Kalender",
};

interface TimelinePageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function TimelinePage({ searchParams }: TimelinePageProps) {
  const [params, { profile }, payload] = await Promise.all([
    searchParams,
    requireAuthenticatedContext(),
    getTimelineData(),
  ]);

  const initialView =
    params.view === "calendar"
      ? "calendar"
      : params.view === "gantt"
        ? "gantt"
        : "phases";

  return (
    <TimelineClient
      initialTasks={payload.tasks}
      projects={payload.projects}
      initialDependencies={payload.dependencies}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
      currentUserId={profile.id}
      migrationPending={payload.migrationPending}
      initialView={initialView}
    />
  );
}
