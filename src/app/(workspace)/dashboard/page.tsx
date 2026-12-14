import type { Metadata } from "next";
import type { CSSProperties } from "react";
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

function staggerStyle(index: number): CSSProperties {
  return { "--stagger": index } as CSSProperties;
}

function getFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "Tim";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

function CompletionGauge({
  percent,
  completed,
  total,
}: {
  percent: number;
  completed: number;
  total: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const totalSegments = 18;
  const filledSegments = Math.round((clamped / 100) * totalSegments);
  const cx = 110;
  const cy = 112;
  const radius = 84;

  const segments = Array.from({ length: totalSegments }, (_, index) => {
    const t = index / (totalSegments - 1);
    const angleDeg = -180 + t * 180;
    const angleRad = (angleDeg * Math.PI) / 180;
    const x = cx + radius * Math.cos(angleRad);
    const y = cy + radius * Math.sin(angleRad);
    const isFilled = index < filledSegments;
    const isGoldAccent =
      isFilled && filledSegments > 0 && index >= Math.max(0, filledSegments - 3);

    return {
      index,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      rotate: Number((angleDeg + 90).toFixed(2)),
      isFilled,
      isGoldAccent,
    };
  });

  return (
    <div className="relative mx-auto mt-2 flex w-full max-w-[236px] flex-col items-center">
      <svg
        viewBox="0 0 220 128"
        className="w-full overflow-visible"
        role="img"
        aria-label={`Tingkat penyelesaian ${clamped} persen, ${completed} dari ${total} tugas selesai`}
      >
        {segments.map((seg) => (
          <rect
            key={seg.index}
            x={seg.x - 4}
            y={seg.y - 11}
            width={8}
            height={22}
            rx={4}
            transform={`rotate(${seg.rotate} ${seg.x} ${seg.y})`}
            className={seg.isFilled ? "gauge-segment-pop" : undefined}
            style={
              {
                "--seg-idx": seg.index,
                fill: !seg.isFilled
                  ? "var(--border-default)"
                  : seg.isGoldAccent
                    ? "var(--brand-gold)"
                    : "var(--brand-primary)",
                opacity: seg.isFilled ? 1 : 0.65,
              } as CSSProperties
            }
          />
        ))}
      </svg>

      <div className="-mt-12 text-center">
        <p className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] tabular-nums">
          {clamped}%
        </p>
        <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
          {completed} dari {total} tugas selesai
        </p>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const [data, branding] = await Promise.all([
    getDashboardSummary(),
    getWorkspaceBranding(),
  ]);
  const isHead = isHeadOfMediaRole(data.profile.role);
  const isMarketing = isMarketingRole(data.profile.role);
  const firstName = getFirstName(data.profile.full_name);

  const activeTasksCount = Math.max(
    0,
    data.summary.total_tasks - data.summary.completed
  );
  const activeProjectsCount = data.projects.filter(
    (project) => project.status === "active"
  ).length;
  const featuredProject =
    data.projects.find((project) => project.status === "active") ??
    data.projects[0] ??
    null;
  const featuredRatio =
    !featuredProject || featuredProject.total_tasks === 0
      ? 0
      : Math.round(
          (featuredProject.completed_tasks / featuredProject.total_tasks) * 100
        );

  return (
    <div className="space-y-6">
      {/* Greeting header + Primary action pills */}
      <section
        style={staggerStyle(0)}
        className="pop-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--brand-khaki)] uppercase">
            {branding.workspace_name} · {branding.tagline}
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Selamat datang, {firstName}!
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--text-muted)]">
            {isHead
              ? "Pantau progres proyek, antrean QC, load kerja tim, dan deadline dari brief hingga konfirmasi publikasi."
              : isMarketing
                ? "Mode monitoring: pantau progres proyek, jadwal produksi, beban kerja tim, dan daftar asset dalam satu tampilan."
                : "Pantau daftar tugas produksi, tenggat waktu terdekat, dan status QC terbaru Anda."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isMarketing ? (
            <Link
              href="/tasks?new=1"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] transition-opacity hover:opacity-90 active:scale-[0.985]"
            >
              <WorkspaceIcon name="plus" size={16} />
              <span>Tambah Tugas Baru</span>
            </Link>
          ) : (
            <Link
              href="/tasks"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] transition-opacity hover:opacity-90 active:scale-[0.985]"
            >
              <span>Buka Tugas Produksi</span>
            </Link>
          )}

          {isHead && (
            <Link
              href="/approvals"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <span>Antrean QC</span>
              <span className="rounded-full bg-[var(--status-warn-bg)] px-2 py-0.5 text-xs font-bold text-[var(--status-warn-ink)]">
                {data.summary.in_review}
              </span>
            </Link>
          )}

          {isMarketing && (
            <Link
              href="/assets"
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Lihat Daftar Asset
            </Link>
          )}
        </div>
      </section>

      {/* 12-Column Tactile Bento Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left column (8 cols): 4 KPI Tiles + Active Projects + Upcoming Deadlines */}
        <div className="space-y-5 lg:col-span-8">
          {/* 4 Operational KPI Tiles with distinct contextual roles */}
          <section
            aria-label="Indikator operasional"
            className="grid grid-cols-2 gap-4 sm:grid-cols-4"
          >
            <Link
              href="/tasks"
              style={staggerStyle(1)}
              className="bento-card bento-card-interactive pop-in group flex flex-col justify-between rounded-[20px] p-5 hover:border-[var(--brand-primary)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
                  <WorkspaceIcon name="tasks" size={18} />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-3xl">
                  {activeTasksCount}
                </p>
                <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                  Tugas aktif
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Dari {data.summary.total_tasks} total tugas
                </p>
              </div>
            </Link>

            <Link
              href="/tasks?status=in_production"
              style={staggerStyle(2)}
              className="bento-card bento-card-interactive pop-in group flex flex-col justify-between rounded-[20px] p-5 hover:border-[var(--brand-primary)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
                  <WorkspaceIcon name="timeline" size={18} />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-3xl">
                  {data.summary.in_production}
                </p>
                <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                  Dalam produksi
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Sedang dikerjakan PIC
                </p>
              </div>
            </Link>

            <Link
              href={isHead ? "/approvals" : "/tasks?status=in_review"}
              style={staggerStyle(3)}
              className="bento-card bento-card-interactive pop-in group flex flex-col justify-between rounded-[20px] p-5 hover:border-[var(--brand-gold)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]">
                  <WorkspaceIcon name="approvals" size={18} />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-extrabold tracking-tight text-[var(--brand-khaki)] tabular-nums sm:text-3xl">
                  {data.summary.in_review}
                </p>
                <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                  Menunggu QC
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {isHead ? "Perlu keputusan Anda" : "Sedang direview Head"}
                </p>
              </div>
            </Link>

            <Link
              href="/tasks?status=completed"
              style={staggerStyle(4)}
              className="bento-card bento-card-interactive pop-in group flex flex-col justify-between rounded-[20px] p-5 hover:border-[var(--status-ok-ink)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]">
                  <WorkspaceIcon name="check" size={18} />
                </span>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-extrabold tracking-tight text-[var(--status-ok-ink)] tabular-nums sm:text-3xl">
                  {data.summary.completed}
                </p>
                <p className="mt-1 text-xs font-bold text-[var(--text-primary)]">
                  Tugas selesai
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Tuntas &amp; terverifikasi
                </p>
              </div>
            </Link>
          </section>

          {/* Active Projects Bento Card */}
          <section
            aria-labelledby="active-projects-heading"
            style={staggerStyle(5)}
            className="bento-card pop-in rounded-[22px] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2
                  id="active-projects-heading"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Proyek yang bergerak
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Ringkasan progres proyek dan campaign dalam cakupan Anda
                </p>
              </div>
              <Link
                href="/projects"
                className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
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
                      className="inline-flex h-11 items-center rounded-full bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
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
                      : Math.round(
                          (project.completed_tasks / project.total_tasks) * 100
                        );
                  return (
                    <li key={project.id} className="py-3.5 first:pt-1 last:pb-0">
                      <Link
                        href={`/projects/${project.id}`}
                        className="group flex flex-col gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-[var(--bg-subtle)]/70 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--brand-primary)] tabular-nums">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                              {project.name}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                              <ProjectStatusBadge status={project.status} />
                              <span>
                                {project.completed_tasks}/{project.total_tasks}{" "}
                                selesai
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 sm:w-40">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div
                              className="progress-sweep h-full rounded-full"
                              style={{
                                width: `${ratio}%`,
                                background:
                                  "linear-gradient(90deg, var(--brand-primary) 0%, var(--brand-gold) 100%)",
                              }}
                            />
                          </div>
                          <span className="w-10 text-right text-xs font-bold text-[var(--text-primary)] tabular-nums">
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

          {/* Upcoming Deadlines Bento Card */}
          <section
            aria-labelledby="upcoming-deadlines-heading"
            style={staggerStyle(6)}
            className="bento-card pop-in rounded-[22px] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2
                  id="upcoming-deadlines-heading"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Deadline berikutnya
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Tugas aktif prioritas dengan tenggat waktu terdekat
                </p>
              </div>
              <Link
                href="/timeline?view=calendar"
                className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Timeline &amp; Kalender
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
                      const overdue = isTaskOverdue(
                        task.due_date,
                        task.status,
                        new Date(),
                        task.submitted_for_review_at
                      );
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

        {/* Right column (4 cols): Featured Project + Completion Gauge + Team Workload */}
        <div className="space-y-5 lg:col-span-4">
          {/* Featured Project Card with Diagonal-Hatched Progress Bar */}
          <section
            aria-labelledby="featured-project-heading"
            style={staggerStyle(2)}
            className="bento-card pop-in rounded-[22px] p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-[0.12em] text-[var(--brand-khaki)] uppercase">
                  Fokus Proyek
                </p>
                <h2
                  id="featured-project-heading"
                  className="mt-1 text-base font-bold text-[var(--text-primary)]"
                >
                  {featuredProject ? featuredProject.name : "Belum ada proyek aktif"}
                </h2>
              </div>
              {featuredProject && (
                <ProjectStatusBadge status={featuredProject.status} />
              )}
            </div>

            {featuredProject ? (
              <>
                <div className="mt-4 h-7 w-full overflow-hidden rounded-xl bg-[var(--bg-subtle)] p-1">
                  <div
                    className="hatch-progress-fill progress-sweep h-full rounded-lg"
                    style={{
                      width: `${Math.max(featuredRatio, featuredProject.total_tasks > 0 ? 6 : 0)}%`,
                    }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {featuredProject.completed_tasks}/{featuredProject.total_tasks}{" "}
                    tugas selesai ({featuredRatio}%)
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {featuredProject.end_date
                      ? `Target ${formatDate(featuredProject.end_date)}`
                      : "Tanpa tenggat"}
                  </span>
                </div>

                <Link
                  href={`/projects/${featuredProject.id}`}
                  className="mt-5 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Lihat detail proyek
                </Link>
              </>
            ) : (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                Tambahkan proyek aktif di halaman Proyek &amp; Campaign untuk melihat progres fokus di sini.
              </p>
            )}
          </section>

          {/* Semicircular 18-Segment Completion Rate Gauge */}
          <section
            aria-labelledby="completion-rate-heading"
            style={staggerStyle(4)}
            className="bento-card pop-in rounded-[22px] p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="completion-rate-heading"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Tingkat penyelesaian
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Progres seluruh tugas aktif workspace
                </p>
              </div>
              <Link
                href="/tasks"
                aria-label="Lihat semua tugas"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <WorkspaceIcon name="external" size={15} />
              </Link>
            </div>

            <CompletionGauge
              percent={data.summary.progress_percent}
              completed={data.summary.completed}
              total={data.summary.total_tasks}
            />

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border-default)] pt-4">
              <div className="rounded-2xl bg-[var(--bg-subtle)]/80 px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Proyek aktif
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
                  {activeProjectsCount}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--bg-subtle)]/80 px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Melewati deadline
                </p>
                <p
                  className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                    data.summary.overdue > 0
                      ? "text-[var(--status-danger-ink)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {data.summary.overdue}
                </p>
              </div>
            </div>
          </section>

          {/* Team Workload Card */}
          <section
            aria-labelledby="team-workload-heading"
            style={staggerStyle(6)}
            className="bento-card pop-in rounded-[22px] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2
                  id="team-workload-heading"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Beban kerja tim
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Distribusi tugas aktif per anggota
                </p>
              </div>
              <Link
                href="/team"
                className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Load kerja
              </Link>
            </div>

            {data.team_workload.length === 0 ? (
              <EmptyState
                title="Belum ada anggota tim kreatif aktif"
                description="Anggota tim yang aktif pada tabel profiles akan tampil di sini."
              />
            ) : (
              <ul className="space-y-2.5">
                {data.team_workload.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/80 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarChip
                        name={member.full_name}
                        avatarUrl={member.avatar_url}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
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
                    <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--text-primary)] tabular-nums">
                      {member.active_tasks} aktif
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
