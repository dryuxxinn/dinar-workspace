import type { Metadata } from "next";
import { listTasks } from "@/features/tasks";
import { listProjects } from "@/features/projects";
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
  }>;
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const params = await searchParams;
  const { supabase, profile } = await requireAuthenticatedContext();
  const isHead = isHeadOfMediaRole(profile.role);

  const [tasksRes, projectsRes, creativesRes] = await Promise.all([
    listTasks({ page: "1", limit: "100" }),
    listProjects({ page: "1", limit: "100" }),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "creative")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  return (
    <TaskBoardClient
      initialTasks={tasksRes.data}
      projects={projectsRes.data.map((p) => ({ id: p.id, name: p.name }))}
      creatives={creativesRes.data ?? []}
      isHeadOfMedia={isHead}
      defaultOpenCreate={params.new === "1"}
      defaultProjectId={params.project_id ?? ""}
      initialStatusFilter={params.status ?? "all"}
    />
  );
}
