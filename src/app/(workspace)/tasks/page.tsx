import type { Metadata } from "next";
import { listActiveProjectOptions } from "@/features/projects";
import { listTasks } from "@/features/tasks";
import { listBriefTemplates } from "@/features/brief-templates";
import { TaskBoardClient } from "@/features/tasks/components/task-board-client";
import {
  isHeadOfMediaRole,
  isMarketingRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Tugas Produksi",
};

interface TasksPageProps {
  searchParams: Promise<{
    new?: string;
    project_id?: string;
    status?: string;
    template_id?: string;
  }>;
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const params = await searchParams;
  const { supabase, profile } = await requireAuthenticatedContext();
  const isHead = isHeadOfMediaRole(profile.role);
  const canCreateTask = !isMarketingRole(profile.role);

  const [tasksRes, projectOptions, creativesRes, templatesRes] = await Promise.all([
    listTasks({ page: "1", limit: "100" }),
    listActiveProjectOptions(),
    isHead
      ? supabase
          .from("profiles")
          .select("id, full_name, email, role")
          .in("role", ["creative", "head_of_media"])
          .eq("is_active", true)
          .order("full_name", { ascending: true })
      : Promise.resolve({ data: [] }),
    isHead ? listBriefTemplates() : Promise.resolve({ data: [], migrationPending: false }),
  ]);

  return (
    <TaskBoardClient
      initialTasks={tasksRes.data}
      projects={projectOptions}
      creatives={creativesRes.data ?? []}
      briefTemplates={templatesRes.data}
      isHeadOfMedia={isHead}
      canCreateTask={canCreateTask}
      currentUserId={profile.id}
      currentUserName={profile.full_name}
      defaultOpenCreate={canCreateTask && params.new === "1"}
      defaultProjectId={params.project_id ?? ""}
      defaultTemplateId={params.template_id ?? ""}
      initialStatusFilter={params.status ?? "all"}
    />
  );
}
