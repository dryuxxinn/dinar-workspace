"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showWorkspaceToast } from "@/components/ui/workspace-toast";
import { ROLE_LABELS, USER_ROLES } from "@/lib/constants/workspace";
import { formatDate } from "@/lib/utils/format";
import { AvatarChip } from "@/components/ui/avatar-chip";
import { TaskStatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorBanner } from "@/components/ui/state-feedback";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";
import type { TeamMemberDetail } from "@/features/team";
import type { UserRole } from "@/types/database.types";

interface TeamManagerClientProps {
  members: TeamMemberDetail[];
  currentUserId: string;
  isHeadOfMedia: boolean;
}

type StatusFilter = "active" | "inactive" | "all";

export function TeamManagerClient({
  members,
  currentUserId,
  isHeadOfMedia,
}: TeamManagerClientProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Create member dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("creative");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit member dialog state
  const [editingMember, setEditingMember] = useState<TeamMemberDetail | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("creative");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset other member's password dialog state (Head of Media only)
  const [passwordMember, setPasswordMember] = useState<TeamMemberDetail | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const activeCount = members.filter((m) => m.profile.is_active).length;
  const inactiveCount = members.length - activeCount;

  const filteredMembers = members.filter((member) => {
    if (statusFilter === "active" && !member.profile.is_active) return false;
    if (statusFilter === "inactive" && member.profile.is_active) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        member.profile.full_name.toLowerCase().includes(q) ||
        member.profile.email.toLowerCase().includes(q) ||
        ROLE_LABELS[member.profile.role].toLowerCase().includes(q)
      );
    }
    return true;
  });

  function openCreateDialog() {
    setCreateError(null);
    setNewFullName("");
    setNewEmail("");
    setNewRole("creative");
    setNewPassword("");
    setShowNewPassword(false);
    setCreateOpen(true);
  }

  function openEditDialog(member: TeamMemberDetail) {
    setEditError(null);
    setEditingMember(member);
    setEditFullName(member.profile.full_name);
    setEditRole(member.profile.role);
    setEditIsActive(member.profile.is_active);
  }

  function openPasswordDialog(member: TeamMemberDetail) {
    setPasswordError(null);
    setPasswordMember(member);
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
  }

  function closePasswordDialog() {
    setPasswordMember(null);
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setPasswordError(null);
  }

  async function handleResetMemberPassword(event: FormEvent) {
    event.preventDefault();
    if (!passwordMember) return;

    setPasswordError(null);
    setBannerSuccess(null);
    setBannerError(null);

    if (resetNewPassword.length < 8) {
      setPasswordError("Password baru minimal 8 karakter.");
      return;
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setPasswordError("Konfirmasi password tidak cocok dengan password baru.");
      return;
    }

    setPasswordSubmitting(true);
    try {
      const response = await fetch(
        `/api/team/members/${passwordMember.profile.id}/password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            new_password: resetNewPassword,
            confirm_password: resetConfirmPassword,
          }),
        }
      );

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPasswordError(
          payload?.error?.message ?? "Gagal mengubah password anggota."
        );
        return;
      }

      const targetName = passwordMember.profile.full_name;
      closePasswordDialog();
      setBannerSuccess(
        `Password akun "${targetName}" telah diperbarui. Sampaikan password baru secara aman kepada anggota tersebut.`
      );
      showWorkspaceToast({
        title: "Password anggota diperbarui",
        description: targetName,
      });
    } catch {
      setPasswordError("Koneksi terputus saat memperbarui password anggota.");
    } finally {
      setPasswordSubmitting(false);
    }
  }

  async function handleCreateMember(event: FormEvent) {
    event.preventDefault();
    setCreateError(null);
    setBannerSuccess(null);
    setBannerError(null);
    setCreateSubmitting(true);

    try {
      const response = await fetch("/api/team/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newFullName,
          email: newEmail,
          role: newRole,
          password: newPassword,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setCreateError(payload?.error?.message ?? "Gagal menambahkan anggota tim.");
        return;
      }

      const createdMemberName = newFullName.trim();
      setCreateOpen(false);
      setBannerSuccess(`Akun "${createdMemberName}" berhasil dibuat dan langsung aktif.`);
      showWorkspaceToast({
        title: "Anggota baru ditambahkan",
        description: createdMemberName,
      });
      router.refresh();
    } catch {
      setCreateError("Koneksi terputus saat menambahkan anggota tim.");
    } finally {
      setCreateSubmitting(false);
    }
  }

  async function handleUpdateMember(event: FormEvent) {
    event.preventDefault();
    if (!editingMember) return;

    setEditError(null);
    setBannerSuccess(null);
    setBannerError(null);
    setEditSubmitting(true);

    try {
      const response = await fetch(`/api/team/members/${editingMember.profile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editFullName,
          role: editRole,
          is_active: editIsActive,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setEditError(payload?.error?.message ?? "Gagal memperbarui akun anggota.");
        return;
      }

      const targetName = editFullName.trim() || editingMember.profile.full_name;
      setEditingMember(null);
      setBannerSuccess(`Pengaturan akun "${targetName}" telah diperbarui.`);
      showWorkspaceToast({
        title: "Akun anggota diperbarui",
        description: targetName,
      });
      router.refresh();
    } catch {
      setEditError("Koneksi terputus saat memperbarui data anggota.");
    } finally {
      setEditSubmitting(false);
    }
  }

  const editingSelf = editingMember?.profile.id === currentUserId;

  return (
    <div className="space-y-6">
      <div
        style={{ "--stagger": 0 } as CSSProperties}
        className="pop-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Tim &amp; Load Kerja
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-wide text-[var(--text-primary)] uppercase">
            Distribusi Pekerjaan Tim Media ({activeCount} Aktif)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Pantau load kerja aktif, antrean QC, revisi, dan kelola akses anggota tim media.
          </p>
        </div>

        {isHeadOfMedia && (
          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-primary-ink)] shadow-[0_8px_20px_rgba(29,66,79,0.2)] hover:opacity-90 active:scale-[0.985]"
          >
            <WorkspaceIcon name="plus" size={16} />
            Tambah anggota
          </button>
        )}
      </div>

      {bannerSuccess && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm font-medium text-[var(--status-ok-ink)]"
        >
          {bannerSuccess}
        </div>
      )}

      {bannerError && (
        <ErrorBanner title="Aksi anggota gagal" message={bannerError} />
      )}

      <div
        style={{ "--stagger": 1 } as CSSProperties}
        className="bento-card pop-in flex flex-col gap-3 rounded-[18px] p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="w-full sm:max-w-xs">
          <label htmlFor="team-search" className="sr-only">
            Cari anggota tim
          </label>
          <input
            id="team-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, email, atau role..."
            className="field-control min-h-11"
          />
        </div>

        {isHeadOfMedia && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status akun">
            {(
              [
                { key: "active", label: `Aktif (${activeCount})` },
                { key: "inactive", label: `Nonaktif (${inactiveCount})` },
                { key: "all", label: `Semua (${members.length})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  aria-pressed={active}
                  className={`inline-flex min-h-11 cursor-pointer items-center rounded-[6px] border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filteredMembers.length === 0 ? (
        <EmptyState
          title="Tidak ada anggota yang sesuai filter"
          description={
            statusFilter === "inactive"
              ? "Saat ini semua akun anggota tim berada dalam status aktif."
              : "Ubah kata kunci pencarian atau tambahkan anggota tim baru."
          }
          action={
            isHeadOfMedia && statusFilter !== "inactive" ? (
              <button
                type="button"
                onClick={openCreateDialog}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)]"
              >
                Tambah anggota
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredMembers.map((member, idx) => {
            const isSelf = member.profile.id === currentUserId;
            return (
              <section
                key={member.profile.id}
                style={{ "--stagger": Math.min(idx + 2, 7) } as CSSProperties}
                className={`bento-card bento-card-interactive pop-in rounded-[20px] p-5 ${
                  member.profile.is_active
                    ? ""
                    : "border-[var(--border-strong)] opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarChip
                      name={member.profile.full_name}
                      avatarUrl={member.profile.avatar_url}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-[var(--text-primary)]">
                          {member.profile.full_name}
                        </h2>
                        {isSelf && (
                          <span className="rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            Anda
                          </span>
                        )}
                        {!member.profile.is_active && (
                          <span className="rounded-[4px] bg-[var(--status-danger-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-danger-ink)]">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {ROLE_LABELS[member.profile.role]} · {member.profile.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="shrink-0 rounded-[4px] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]">
                      {member.counts.active} aktif
                    </span>
                    {isHeadOfMedia && !isSelf && (
                      <button
                        type="button"
                        onClick={() => openPasswordDialog(member)}
                        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        Ubah password
                      </button>
                    )}
                    {isHeadOfMedia && (
                      <button
                        type="button"
                        onClick={() => openEditDialog(member)}
                        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        Kelola
                      </button>
                    )}
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 rounded-[6px] bg-[var(--bg-subtle)] p-3 text-center text-xs sm:grid-cols-5">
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
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-[var(--text-muted)]">Selesai</dt>
                    <dd
                      className={`mt-0.5 font-bold ${
                        member.counts.completed > 0
                          ? "text-[var(--status-ok-ink)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {member.counts.completed}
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
            );
          })}
        </div>
      )}

      {/* Modal Tambah Anggota */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Anggota Tim"
        description="Buat akun Supabase Auth dan profil workspace secara langsung untuk anggota baru."
      >
        <form onSubmit={handleCreateMember} className="space-y-4">
          {createError && (
            <ErrorBanner title="Gagal membuat akun" message={createError} />
          )}

          <div>
            <label
              htmlFor="new-member-name"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Nama Lengkap
            </label>
            <input
              id="new-member-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Contoh: Nadya Putri"
              className="field-control mt-1.5 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="new-member-email"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Email Kerja
            </label>
            <input
              id="new-member-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="nama@dinarkr.internal"
              className="field-control mt-1.5 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="new-member-role"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Role Workspace
            </label>
            <select
              id="new-member-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="field-control mt-1.5 min-h-11"
            >
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="new-member-password"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Password Awal
            </label>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Minimal 8 karakter. Bagikan secara aman ke anggota agar dapat segera masuk.
            </p>
            <div className="relative mt-1.5">
              <input
                id="new-member-password"
                type={showNewPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="field-control min-h-11 pr-28"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute inset-y-0 right-1.5 my-auto inline-flex min-h-11 cursor-pointer items-center px-2.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
              >
                {showNewPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {createSubmitting ? "Menyimpan..." : "Buat akun"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Kelola Anggota */}
      <ModalDialog
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title="Kelola Anggota Tim"
        description={
          editingMember
            ? `Perbarui nama, role, atau status aktif akun ${editingMember.profile.email}.`
            : undefined
        }
      >
        {editingMember && (
          <form onSubmit={handleUpdateMember} className="space-y-4">
            {editError && (
              <ErrorBanner title="Gagal memperbarui akun" message={editError} />
            )}

            <div>
              <label
                htmlFor="edit-member-name"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Nama Lengkap
              </label>
              <input
                id="edit-member-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="field-control mt-1.5 min-h-11"
              />
            </div>

            <div>
              <label
                htmlFor="edit-member-role"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Role Workspace
              </label>
              {editingSelf && (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Role akun Anda sendiri terkunci untuk mencegah kehilangan akses manajemen.
                </p>
              )}
              <select
                id="edit-member-role"
                value={editRole}
                disabled={editingSelf}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
                className="field-control mt-1.5 min-h-11 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Status Akses Akun
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {editingSelf
                      ? "Akun Anda sendiri tidak dapat dinonaktifkan."
                      : editIsActive
                        ? "Akun aktif dan dapat mengakses workspace."
                        : "Akun nonaktif. Pengguna diblokir masuk hingga diaktifkan kembali."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={editingSelf}
                  onClick={() => setEditIsActive((prev) => !prev)}
                  className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-[6px] border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                    editIsActive
                      ? "cursor-pointer border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
                      : "cursor-pointer border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
                  }`}
                >
                  {editIsActive ? "Nonaktifkan" : "Aktifkan kembali"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editSubmitting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {editSubmitting ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Modal Ubah Password Anggota Lain (Head of Media) */}
      <ModalDialog
        open={Boolean(passwordMember)}
        onClose={closePasswordDialog}
        title="Ubah Password Anggota"
        description={
          passwordMember
            ? `Tetapkan password baru untuk akun ${passwordMember.profile.full_name} (${passwordMember.profile.email}).`
            : undefined
        }
      >
        {passwordMember && (
          <form onSubmit={handleResetMemberPassword} className="space-y-4">
            {passwordError && (
              <ErrorBanner
                title="Gagal memperbarui password"
                message={passwordError}
              />
            )}

            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-muted)]">
              Target akun:{" "}
              <strong className="text-[var(--text-primary)]">
                {passwordMember.profile.full_name}
              </strong>{" "}
              ({passwordMember.profile.email}). Perubahan password berlaku segera dan tercatat di audit trail tanpa menyimpan isi password.
            </div>

            <div>
              <label
                htmlFor="reset-member-new-password"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Password baru
              </label>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Minimal 8 karakter. Sampaikan secara aman ke anggota terkait setelah disimpan.
              </p>
              <div className="relative mt-1.5">
                <input
                  id="reset-member-new-password"
                  type={showResetPassword ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="field-control min-h-11 pr-28"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-1.5 my-auto inline-flex min-h-11 cursor-pointer items-center px-2.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  {showResetPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-member-confirm-password"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Konfirmasi password baru
              </label>
              <input
                id="reset-member-confirm-password"
                type={showResetPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="field-control mt-1.5 min-h-11"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closePasswordDialog}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={passwordSubmitting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-semibold text-[var(--brand-primary-ink)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {passwordSubmitting ? "Menyimpan..." : "Simpan password baru"}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
