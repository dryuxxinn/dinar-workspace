import type { Metadata } from "next";
import { listTasks } from "@/features/tasks";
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

  // Fetch only id & name for project filter dropdown instead of running full project stats queries
  const [tasksRes, projectsRes, creativesRes] = await Promise.all([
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
  ]);

  return (
    <TaskBoardClient
      initialTasks={tasksRes.data}
      projects={projectsRes.data ?? []}
      creatives={creativesRes.data ?? []}
      isHeadOfMedia={isHead}
      defaultOpenCreate={params.new === "1"}
      defaultProjectId={params.project_id ?? ""}
      initialStatusFilter={params.status ?? "all"}
    />
  );
}
