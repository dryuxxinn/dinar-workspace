import type { Metadata } from "next";
import Link from "next/link";
import { getDashboardSummary } from "@/features/dashboard";
import { getWorkspaceBranding } from "@/features/workspace-settings";
import {
  isHeadOfMediaRole,
  isMarketingRole,
} from "@/lib/permissions/permissions";
import { formatDate, isTaskOverdue } from "@/lib/utils/format";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import { AvatarChip } from "@/components/ui/avatar-chip";
import {
  ProjectStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/state-feedback";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

export const metadata: Metadata = {
  title: "Home",
};

export default async function DashboardPage() {
  const [data, branding] = await Promise.all([
    getDashboardSummary(),
    getWorkspaceBranding(),
  ]);
  const isHead = isHeadOfMediaRole(data.profile.role);
  const isMarketing = isMarketingRole(data.profile.role);

  return (
    <div className="space-y-6">
      {/* Unified editorial brand hero banner */}
      <section className="grid gap-6 rounded-[11px] bg-[var(--hero-bg)] p-6 text-[var(--hero-ink)] sm:p-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--brand-gold)] uppercase">
            {branding.workspace_name} · {branding.workspace_subtitle}
          </p>
          <h1 className="font-display mt-2 text-3xl leading-[1.08] font-semibold tracking-wide uppercase sm:text-4xl">
            Dari ide pertama, hingga karya terakhir.
          </h1>
          <p className="mt-3 max-w-lg text-sm text-[var(--hero-muted)]">
            {isHead
              ? "Pantau progres proyek, antrean QC, load kerja tim, dan deadline dari brief hingga konfirmasi publikasi."
              : isMarketing
                ? "Mode monitoring: pantau seluruh progres proyek, jadwal produksi, load kerja tim, dan daftar aset dalam satu tampilan hanya lihat."
                : "Alur terstruktur dari brief hingga konfirmasi publikasi beserta tenggat waktu dan status QC terbaru."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!isMarketing && (
              <Link
                href="/tasks?new=1"
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-[var(--brand-gold)] px-4 text-sm font-bold text-[#14282f] transition-opacity hover:opacity-90"
              >
                <WorkspaceIcon name="plus" size={16} />
                <span>Tambah tugas</span>
              </Link>
            )}
            <Link
              href="/tasks"
              className={`inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] px-4 text-sm transition-colors ${
                isMarketing
                  ? "bg-[var(--brand-gold)] font-bold text-[#14282f] hover:opacity-90"
                  : "border border-white/25 font-semibold text-[var(--hero-ink)] hover:bg-white/10"
              }`}
            >
              Buka tugas produksi
            </Link>
            {isMarketing && (
              <Link
                href="/assets"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] border border-white/25 px-4 text-sm font-semibold text-[var(--hero-ink)] transition-colors hover:bg-white/10"
              >
                Lihat daftar asset
              </Link>
            )}
            {isHead && (
              <Link
                href="/approvals"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] border border-white/25 px-4 text-sm font-semibold text-[var(--hero-ink)] transition-colors hover:bg-white/10"
              >
                Antrean QC ({data.summary.in_review})
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start border-t border-white/15 pt-5 lg:col-span-5 lg:items-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <p className="font-editorial text-2xl leading-snug text-[var(--brand-gold)] sm:text-3xl lg:text-right">
            {branding.tagline}
          </p>
          {data.team_workload.length > 0 && (
            <div className="mt-4 flex -space-x-2">
              {data.team_workload.slice(0, 6).map((member) => (
                <AvatarChip
                  key={member.id}
                  name={member.full_name}
                  avatarUrl={member.avatar_url}
                  size="md"
                />
              ))}
            </div>
          )}
          <p className="mt-5 text-[11px] font-semibold tracking-[0.16em] text-[var(--hero-muted)] uppercase">
            Brief / Produksi / QC / Publikasi
          </p>
        </div>
      </section>

      {/* Operational KPI strip: asymmetric progress focal block + 3 decision links */}
      <section aria-label="Indikator operasional" className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <p className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Progres keseluruhan
          </p>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-4xl font-semibold text-[var(--text-primary)]">
              {data.summary.progress_percent}%
            </span>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {data.summary.completed} dari {data.summary.total_tasks} tugas selesai
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full bg-[var(--brand-primary)] transition-all"
              style={{ width: `${data.summary.progress_percent}%` }}
            />
          </div>
        </div>

        <Link
          href="/tasks?status=in_production"
          className="flex flex-col justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--brand-primary)] lg:col-span-2"
        >
          <p className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Dalam produksi
          </p>
          <p className="font-display mt-3 text-3xl font-semibold text-[var(--text-primary)]">
            {data.summary.in_production}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
            Sedang dikerjakan
          </p>
        </Link>

        <Link
          href={isHead ? "/approvals" : "/tasks?status=in_review"}
          className="flex flex-col justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--brand-primary)] lg:col-span-3"
        >
          <p className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Perlu review / QC
          </p>
          <p className="font-display mt-3 text-3xl font-semibold text-[var(--brand-khaki)]">
            {data.summary.in_review}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
            Menunggu keputusan Head of Media
          </p>
        </Link>

        <Link
          href="/tasks"
          className="flex flex-col justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--status-danger-ink)] lg:col-span-2"
        >
          <p className="text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Melewati deadline
          </p>
          <p
            className={`font-display mt-3 text-3xl font-semibold ${
              data.summary.overdue > 0
                ? "text-[var(--status-danger-ink)]"
                : "text-[var(--text-primary)]"
            }`}
          >
            {data.summary.overdue}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
            Belum ditandai selesai
          </p>
        </Link>
      </section>

      {/* Projects + Team Workload split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="active-projects-heading"
          className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-7"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2
              id="active-projects-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Proyek yang bergerak
            </h2>
            <Link
              href="/projects"
              className="text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4 hover:opacity-80"
            >
              Semua proyek
            </Link>
          </div>

          {data.projects.length === 0 ? (
            <EmptyState
              title="Belum ada proyek dalam cakupan Anda"
              description={
                isHead
                  ? "Buat proyek atau campaign pertama untuk mulai mengelompokkan tugas produksi."
                  : "Proyek akan muncul di sini setelah Anda ditugaskan pada minimal satu tugas."
              }
              action={
                isHead ? (
                  <Link
                    href="/projects"
                    className="inline-flex h-10 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
                  >
                    Buat proyek pertama
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {data.projects.slice(0, 6).map((project, index) => {
                const ratio =
                  project.total_tasks === 0
                    ? 0
                    : Math.round((project.completed_tasks / project.total_tasks) * 100);
                return (
                  <li key={project.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={`/projects/${project.id}`}
                      className="group flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-muted)]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                            {project.name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                            <ProjectStatusBadge status={project.status} />
                            <span>
                              {project.completed_tasks}/{project.total_tasks} selesai
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:w-32">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full bg-[var(--brand-primary)]"
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-semibold text-[var(--text-muted)]">
                          {ratio}%
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="team-workload-heading"
          className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-5"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2
              id="team-workload-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Tim kreatif
            </h2>
            <Link
              href="/team"
              className="text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4 hover:opacity-80"
            >
              Load kerja
            </Link>
          </div>

          {data.team_workload.length === 0 ? (
            <EmptyState
              title="Belum ada anggota tim kreatif aktif"
              description="Anggota dengan peran creative yang aktif pada tabel profiles akan tampil di sini."
            />
          ) : (
            <ul className="space-y-2.5">
              {data.team_workload.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-[6px] border border-[var(--border-default)] px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AvatarChip
                      name={member.full_name}
                      avatarUrl={member.avatar_url}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {member.full_name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {member.in_review_tasks} di QC
                        {member.overdue_tasks > 0
                          ? ` · ${member.overdue_tasks} terlambat`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-[4px] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]">
                    {member.active_tasks} aktif
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Upcoming deadlines responsive table */}
      <section aria-labelledby="upcoming-deadlines-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="upcoming-deadlines-heading"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            Deadline berikutnya
          </h2>
          <Link
            href="/timeline?view=calendar"
            className="text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4 hover:opacity-80"
          >
            Buka Timeline &amp; Kalender
          </Link>
        </div>

        {data.upcoming_deadlines.length === 0 ? (
          <EmptyState
            title="Belum ada tugas produksi aktif"
            description="Tugas produksi dengan tenggat waktu terdekat akan tampil otomatis di tabel ini."
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="upcoming-deadlines-heading"
            className="table-wrapper"
          >
            <table className="data-table">
              <caption className="visually-hidden">
                Daftar tugas dengan deadline terdekat
              </caption>
              <thead>
                <tr>
                  <th scope="col">Output / Kebutuhan</th>
                  <th scope="col">PIC</th>
                  <th scope="col">Status</th>
                  <th scope="col">Prioritas</th>
                  <th scope="col">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {data.upcoming_deadlines.map((task) => {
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
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {formatTaskProjectLabel(
                            task.project?.name,
                            task.custom_project_label
                          )}
                        </div>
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
                              {task.task_assignments.length > 1
                                ? ` +${task.task_assignments.length - 1}`
                                : ""}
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
                          {overdue ? " (Terlambat)" : ""}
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
