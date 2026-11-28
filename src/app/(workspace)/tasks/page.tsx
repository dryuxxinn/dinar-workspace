import type { Metadata } from "next";
import { listTasks } from "@/features/tasks";
import { listBriefTemplates } from "@/features/brief-templates";
import { TaskBoardClient } from "@/features/tasks/components/task-board-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Board Produksi",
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

  const [tasksRes, projectsRes, creativesRes, templatesRes] = await Promise.all([
    listTasks({ page: "1", limit: "100" }),
    supabase
      .from("projects")
      .select("id, name")
      .is("archived_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "creative")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    isHead ? listBriefTemplates() : Promise.resolve({ data: [], migrationPending: false }),
  ]);

  return (
    <TaskBoardClient
      initialTasks={tasksRes.data}
      projects={projectsRes.data ?? []}
      creatives={creativesRes.data ?? []}
      briefTemplates={templatesRes.data}
      isHeadOfMedia={isHead}
      defaultOpenCreate={params.new === "1"}
      defaultProjectId={params.project_id ?? ""}
      defaultTemplateId={params.template_id ?? ""}
      initialStatusFilter={params.status ?? "all"}
    />
  );
}
