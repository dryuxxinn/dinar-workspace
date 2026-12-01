import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTaskDetail } from "@/features/tasks";
import { TaskDetailClient } from "@/features/tasks/components/task-detail-client";
import {
  isHeadOfMediaRole,
  isMarketingRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Detail Tugas",
};

interface TaskDetailPageProps {
  params: Promise<{ taskId: string }>;
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { taskId } = await params;
  const { supabase, userId, profile } = await requireAuthenticatedContext();

  let task: Awaited<ReturnType<typeof getTaskDetail>>;
  try {
    task = await getTaskDetail(taskId);
  } catch {
    notFound();
  }

  const { data: creatives } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .in("role", ["creative", "head_of_media"])
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  return (
    <TaskDetailClient
      initialTask={task}
      currentUserId={userId}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
      isMarketing={isMarketingRole(profile.role)}
      creatives={creatives ?? []}
    />
  );
}
