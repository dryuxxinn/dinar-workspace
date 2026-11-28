import type { Metadata } from "next";
import Link from "next/link";
import { getTeamWorkload } from "@/features/team";
import { ROLE_LABELS } from "@/lib/constants/workspace";
import { formatDate } from "@/lib/utils/format";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { TaskStatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/state-feedback";

export const metadata: Metadata = {
  title: "Tim & Beban Kerja",
};

export default async function TeamPage() {
  const members = await getTeamWorkload();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Tim &amp; Beban Kerja
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
          Distribusi Pekerjaan Tim Media ({members.length})
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Pantau beban kerja aktif, antrean QC, revisi, dan tugas terlambat setiap anggota tim.
        </p>
      </div>

      {members.length === 0 ? (
        <EmptyState
          title="Belum ada anggota tim aktif"
          description="Tambahkan anggota melalui Supabase Auth dan tabel profiles untuk memantau beban kerja."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {members.map((member) => (
            <section
              key={member.profile.id}
              className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <AvatarChip name={member.profile.full_name} size="md" />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-[var(--text-primary)]">
                      {member.profile.full_name}
                    </h2>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {ROLE_LABELS[member.profile.role]} · {member.profile.email}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-[4px] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]">
                  {member.counts.active} aktif
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-4 gap-2 rounded-[6px] bg-[var(--bg-subtle)] p-3 text-center text-xs">
                <div>
                  <dt className="text-[var(--text-muted)]">Produksi</dt>
                  <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                    {member.counts.in_production}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">QC</dt>
                  <dd className="mt-0.5 font-bold text-[var(--text-primary)]">
                    {member.counts.in_review}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Revisi</dt>
                  <dd className="mt-0.5 font-bold text-[var(--status-warn-ink)]">
                    {member.counts.revision}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Terlambat</dt>
                  <dd
                    className={`mt-0.5 font-bold ${
                      member.counts.overdue > 0
                        ? "text-[var(--status-danger-ink)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {member.counts.overdue}
                  </dd>
                </div>
              </dl>

              {member.tasks.length > 0 && (
                <ul className="mt-4 divide-y divide-[var(--border-default)]">
                  {member.tasks.slice(0, 5).map((task) => (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <Link
                        href={`/tasks/${task.id}`}
                        className="min-w-0 flex-1 truncate font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                      >
                        {task.title}
                        {task.is_primary ? " (PIC Utama)" : ""}
                      </Link>
                      <div className="flex items-center gap-2">
                        <TaskStatusBadge status={task.status} />
                        <span className="text-[var(--text-muted)]">
                          {formatDate(task.due_date)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
