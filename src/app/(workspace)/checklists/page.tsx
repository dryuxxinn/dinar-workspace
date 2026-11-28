import type { Metadata } from "next";
import { listWorkspaceChecklists } from "@/features/tasks";
import { TeamChecklistsClient } from "@/features/tasks/components/team-checklists-client";

export const metadata: Metadata = {
  title: "Checklist Tim",
};

export default async function ChecklistsPage() {
  const items = await listWorkspaceChecklists();
  return <TeamChecklistsClient initialItems={items} />;
}
