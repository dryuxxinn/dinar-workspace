import type { Metadata } from "next";
import { listActivityLogs } from "@/features/activity-logs";
import { ActivityLogsClient } from "@/features/activity-logs/components/activity-logs-client";
import { requireAuthenticatedContext } from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Riwayat Aktivitas",
};

export default async function ActivityPage() {
  const { supabase } = await requireAuthenticatedContext();

  const [logsResult, membersRes] = await Promise.all([
    listActivityLogs({ page: "1", limit: "25" }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .order("full_name", { ascending: true }),
  ]);

  return (
    <ActivityLogsClient
      initialLogs={logsResult.data}
      initialPagination={logsResult.pagination}
      members={membersRes.data ?? []}
    />
  );
}
