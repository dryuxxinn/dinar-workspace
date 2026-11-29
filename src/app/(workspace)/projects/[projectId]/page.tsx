import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProjectById } from "@/features/projects";
import { ProjectDetailActions } from "@/features/projects/components/project-detail-actions";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { sortTasksForUser } from "@/features/tasks/utils/task-sort";
import { AvatarChip } from "@/components/ui/avatar-chip";
import {
  ProjectStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/state-feedback";
import type { TaskPriority, TaskStatus } from "@/types/database.types";

export const metadata: Metadata = {
  title: "Detail Proyek",
};

interface ProjectDetailPageProps {
  params: Promise<{ projectId: string }>;
}

interface ProjectTaskRow {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at?: string | null;
  task_assignments: Array<{
    id: string;
    user_id: string;
    is_primary: boolean;
    profile: {
      id: string;
      full_name: string;
      email: string;
      avatar_url: string | null;
    } | null;
  }>;
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { projectId } = await params;
  const { profile } = await requireAuthenticatedContext();
  const isHead = isHeadOfMediaRole(profile.role);

  let project: Awaited<ReturnType<typeof getProjectById>>;
  try {
    project = await getProjectById(projectId);
  } catch {
    notFound();
  }

  const tasks = sortTasksForUser(
    project.tasks as unknown as ProjectTaskRow[],
    profile.id
  );
  const activeTasks = tasks.filter((t) => t.status !== "cancelled");
  const completedCount = activeTasks.filter((t) => t.status === "completed").length;
  const progress =
    activeTasks.length === 0
      ? 0
      : Math.round((completedCount / activeTasks.length) * 100);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4"
        >
          Kembali ke daftar proyek
        </Link>

        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
                {project.name}
              </h1>
              <ProjectStatusBadge status={project.status} />
            </div>
            {project.description && (
              <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
                {project.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-[var(--text-muted)]">
              <span>Mulai: {formatDate(project.start_date)}</span>
              <span>Target selesai: {formatDate(project.end_date)}</span>
              <span>
                Progres: {completedCount}/{activeTasks.length} tugas ({progress}%)
              </span>
            </div>
          </div>

          {isHead && (
            <ProjectDetailActions
              project={{
                id: project.id,
                name: project.name,
                description: project.description,
                status: project.status,
                start_date: project.start_date,
                end_date: project.end_date,
              }}
            />
          )}
        </div>
      </div>

      <section aria-labelledby="project-tasks-heading" className="space-y-3">
        <h2
          id="project-tasks-heading"
          className="text-base font-bold text-[var(--text-primary)]"
        >
          Daftar tugas produksi ({tasks.length})
        </h2>

        {tasks.length === 0 ? (
          <EmptyState
            title="Belum ada tugas di proyek ini"
            description={
              isHead
                ? "Tambahkan tugas produksi dan tentukan PIC tim kreatif."
                : "Belum ada tugas yang ditugaskan kepada Anda pada proyek ini."
            }
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="project-tasks-heading"
            className="table-wrapper"
          >
            <table className="data-table">
              <caption className="visually-hidden">
                Daftar tugas dalam proyek {project.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Judul tugas</th>
                  <th scope="col">PIC</th>
                  <th scope="col">Status</th>
                  <th scope="col">Prioritas</th>
                  <th scope="col">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task.due_date, task.status);
                  const primary =
                    task.task_assignments.find((a) => a.is_primary) ??
                    task.task_assignments[0];

                  return (
                    <tr key={task.id}>
                      <th scope="row">
                        <Link
                          href={`/tasks/${task.id}`}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                        >
                          {task.title}
                        </Link>
                      </th>
                      <td data-label="PIC">
                        {primary?.profile ? (
                          <div className="inline-flex items-center gap-2">
                            <AvatarChip
                              name={primary.profile.full_name}
                              avatarUrl={primary.profile.avatar_url}
                              isPrimary={primary.is_primary}
                            />
                            <span className="text-xs font-medium">
                              {primary.profile.full_name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">
                            Belum ditentukan
                          </span>
                        )}
                      </td>
                      <td data-label="Status">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td data-label="Prioritas">
                        <TaskPriorityBadge priority={task.priority} />
                      </td>
                      <td data-label="Deadline">
                        <span
                          className={`text-xs font-semibold ${
                            overdue
                              ? "text-[var(--status-danger-ink)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {formatDate(task.due_date)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
