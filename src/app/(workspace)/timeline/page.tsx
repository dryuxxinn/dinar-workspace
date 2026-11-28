import type { Metadata } from "next";
import { getTimelineData } from "@/features/timeline";
import { TimelineClient } from "@/features/timeline/components/timeline-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Timeline",
};

export default async function TimelinePage() {
  const { profile } = await requireAuthenticatedContext();
  const payload = await getTimelineData();

  return (
    <TimelineClient
      initialTasks={payload.tasks}
      projects={payload.projects}
      initialDependencies={payload.dependencies}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
      migrationPending={payload.migrationPending}
    />
  );
}
