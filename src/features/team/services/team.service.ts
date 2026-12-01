import {
  assertHeadOfMedia,
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  notifyUserByEmailIfEnabled,
  scheduleEmailDispatch,
} from "@/lib/notifications/email-notifier";
import { isTaskOverdue } from "@/lib/utils/format";
import { uuidSchema } from "@/lib/validations/common";
import {
  createTeamMemberSchema,
  resetTeamMemberPasswordSchema,
  updateTeamMemberSchema,
} from "@/features/team/schemas/team.schema";
import { recordActivityLog } from "@/features/activity-logs";
import type { ProfileRow, TaskStatus } from "@/types/database.types";

export interface TeamMemberDetail {
  profile: ProfileRow;
  counts: {
    active: number;
    in_production: number;
    in_review: number;
    revision: number;
    completed: number;
    overdue: number;
  };
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    due_date: string | null;
    is_primary: boolean;
  }>;
}

export async function getTeamWorkload(): Promise<TeamMemberDetail[]> {
  const { supabase, profile } = await requireAuthenticatedContext();
  const isHead = isHeadOfMediaRole(profile.role);

  let profilesQuery = supabase
    .from("profiles")
    .select("*")
    .order("is_active", { ascending: false })
    .order("role", { ascending: false })
    .order("full_name", { ascending: true });

  if (!isHead) {
    profilesQuery = profilesQuery.eq("is_active", true);
  }

  const [profilesRes, tasksRes] = await Promise.all([
    profilesQuery,
    supabase
      .from("tasks")
      .select("id, title, status, due_date, task_assignments(user_id, is_primary)")
      .is("archived_at", null)
      .neq("status", "cancelled"),
  ]);

  if (profilesRes.error) throw mapPostgresError(profilesRes.error);
  if (tasksRes.error) throw mapPostgresError(tasksRes.error);

  const tasks = (tasksRes.data ?? []) as Array<{
    id: string;
    title: string;
    status: TaskStatus;
    due_date: string | null;
    task_assignments: Array<{ user_id: string; is_primary: boolean }>;
  }>;

  return (profilesRes.data ?? []).map((member) => {
    const memberTasks = tasks
      .map((task) => {
        const assignment = task.task_assignments.find((a) => a.user_id === member.id);
        if (!assignment) return null;
        return {
          id: task.id,
          title: task.title,
          status: task.status,
          due_date: task.due_date,
          is_primary: assignment.is_primary,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      profile: member,
      counts: {
        active: memberTasks.filter((t) => t.status !== "completed").length,
        in_production: memberTasks.filter((t) => t.status === "in_production").length,
        in_review: memberTasks.filter(
          (t) => t.status === "in_review" || t.status === "management_review"
        ).length,
        revision: memberTasks.filter((t) => t.status === "revision").length,
        completed: memberTasks.filter((t) => t.status === "completed").length,
        overdue: memberTasks.filter((t) => isTaskOverdue(t.due_date, t.status)).length,
      },
      tasks: memberTasks,
    };
  });
}

export async function createTeamMember(rawInput: unknown): Promise<ProfileRow> {
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const input = createTeamMemberSchema.parse(rawInput);
  const admin = createAdminSupabaseClient();

  const { data: existingProfile, error: lookupError } = await admin
    .from("profiles")
    .select("id")
    .eq("email", input.email)
    .maybeSingle();

  if (lookupError) throw mapPostgresError(lookupError);
  if (existingProfile) {
    throw new AppError(
      "WORKFLOW_CONFLICT",
      "Email tersebut sudah terdaftar pada anggota tim lain.",
      409
    );
  }

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.full_name,
      role: input.role,
    },
  });

  if (authError || !authData.user) {
    const msg = authError?.message?.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      throw new AppError(
        "WORKFLOW_CONFLICT",
        "Email tersebut sudah terdaftar pada sistem autentikasi.",
        409
      );
    }
    throw new AppError(
      "DATABASE_ERROR",
      "Gagal membuat akun pengguna baru pada layanan autentikasi.",
      500
    );
  }

  const createdUserId = authData.user.id;
  const { data: createdProfile, error: profileError } = await admin
    .from("profiles")
    .upsert(
      {
        id: createdUserId,
        full_name: input.full_name,
        email: input.email,
        role: input.role,
        is_active: true,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (profileError || !createdProfile) {
    await admin.auth.admin.deleteUser(createdUserId).catch(() => undefined);
    throw profileError
      ? mapPostgresError(profileError)
      : new AppError("DATABASE_ERROR", "Gagal menyimpan profil anggota tim.", 500);
  }

  await recordActivityLog({
    supabase,
    entityType: "profile",
    entityId: createdProfile.id,
    action: "member_created",
    details: {
      full_name: createdProfile.full_name,
      email: createdProfile.email,
      role: createdProfile.role,
    },
  });

  scheduleEmailDispatch(async () => {
    await notifyUserByEmailIfEnabled({
      supabaseAdmin: createAdminSupabaseClient(),
      userId: createdProfile.id,
      category: "security",
      subject: "[DinarKR] Akun Media Workspace Anda telah aktif",
      title: "Selamat datang di DinarKR Media Workspace",
      text: `${profile.full_name} telah membuat akun workspace untuk Anda dengan email ${createdProfile.email}. Silakan masuk menggunakan kredensial awal yang disampaikan oleh Head of Media.`,
      actionPath: "/login",
      ctaLabel: "Masuk ke Workspace",
      bypassPreferences: true,
    });
  });

  return createdProfile;
}

export async function updateTeamMember(
  rawTargetUserId: string,
  rawInput: unknown
): Promise<ProfileRow> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const targetUserId = uuidSchema.parse(rawTargetUserId);
  const input = updateTeamMemberSchema.parse(rawInput);

  if (targetUserId === userId && input.is_active === false) {
    throw new AppError(
      "WORKFLOW_CONFLICT",
      "Anda tidak dapat menonaktifkan akun Anda sendiri.",
      409
    );
  }

  if (targetUserId === userId && input.role && input.role !== "head_of_media") {
    throw new AppError(
      "WORKFLOW_CONFLICT",
      "Anda tidak dapat menurunkan role akun Anda sendiri.",
      409
    );
  }

  const admin = createAdminSupabaseClient();

  const { data: currentTarget, error: targetError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", targetUserId)
    .maybeSingle();

  if (targetError) throw mapPostgresError(targetError);
  if (!currentTarget) {
    throw new AppError("NOT_FOUND", "Anggota tim tidak ditemukan.", 404);
  }

  const losingHeadAccess =
    currentTarget.role === "head_of_media" &&
    currentTarget.is_active &&
    (input.is_active === false ||
      (input.role !== undefined && input.role !== "head_of_media"));

  if (losingHeadAccess) {
    const { count: otherHeadsCount, error: countError } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "head_of_media")
      .eq("is_active", true)
      .neq("id", targetUserId);

    if (countError) throw mapPostgresError(countError);
    if ((otherHeadsCount ?? 0) === 0) {
      throw new AppError(
        "WORKFLOW_CONFLICT",
        "Minimal harus ada satu Head of Media aktif di workspace.",
        409
      );
    }
  }

  const updatePayload: {
    full_name?: string;
    role?: ProfileRow["role"];
    is_active?: boolean;
  } = {};

  if (input.full_name !== undefined) updatePayload.full_name = input.full_name;
  if (input.role !== undefined) updatePayload.role = input.role;
  if (input.is_active !== undefined) updatePayload.is_active = input.is_active;

  const { data: updatedProfile, error: updateError } = await admin
    .from("profiles")
    .update(updatePayload)
    .eq("id", targetUserId)
    .select("*")
    .single();

  if (updateError || !updatedProfile) {
    throw updateError
      ? mapPostgresError(updateError)
      : new AppError("DATABASE_ERROR", "Gagal memperbarui data anggota tim.", 500);
  }

  // Keep Supabase Auth metadata and active ban state aligned with profiles.is_active
  await admin.auth.admin
    .updateUserById(targetUserId, {
      user_metadata: {
        full_name: updatedProfile.full_name,
        role: updatedProfile.role,
      },
      ban_duration: updatedProfile.is_active ? "none" : "876000h",
    })
    .catch((error) => {
      console.error(
        "[TeamService] Auth metadata sync warning:",
        error instanceof Error ? error.name : "UnknownError"
      );
    });

  const action =
    input.is_active === false
      ? "member_deactivated"
      : input.is_active === true && !currentTarget.is_active
        ? "member_reactivated"
        : input.role && input.role !== currentTarget.role
          ? "role_changed"
          : "member_updated";

  await recordActivityLog({
    supabase,
    entityType: "profile",
    entityId: updatedProfile.id,
    action,
    details: {
      full_name: updatedProfile.full_name,
      previous_role: currentTarget.role,
      role: updatedProfile.role,
      previous_is_active: currentTarget.is_active,
      is_active: updatedProfile.is_active,
    },
  });

  return updatedProfile;
}

export async function resetTeamMemberPassword(
  rawTargetUserId: string,
  rawInput: unknown
): Promise<{ user_id: string; full_name: string; email: string }> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const targetUserId = uuidSchema.parse(rawTargetUserId);
  const input = resetTeamMemberPasswordSchema.parse(rawInput);

  if (targetUserId === userId) {
    throw new AppError(
      "WORKFLOW_CONFLICT",
      "Fitur ini khusus untuk mengubah password anggota tim lain.",
      409
    );
  }

  const admin = createAdminSupabaseClient();

  const { data: targetProfile, error: lookupError } = await admin
    .from("profiles")
    .select("id, full_name, email")
    .eq("id", targetUserId)
    .maybeSingle();

  if (lookupError) throw mapPostgresError(lookupError);
  if (!targetProfile) {
    throw new AppError("NOT_FOUND", "Anggota tim tidak ditemukan.", 404);
  }

  const { error: authError } = await admin.auth.admin.updateUserById(
    targetUserId,
    { password: input.new_password }
  );

  if (authError) {
    throw new AppError(
      "DATABASE_ERROR",
      "Gagal memperbarui password pada layanan autentikasi Supabase.",
      500
    );
  }

  // Never log the password value itself in activity_logs
  await recordActivityLog({
    supabase,
    entityType: "profile",
    entityId: targetProfile.id,
    action: "password_reset_by_head",
    details: {
      full_name: targetProfile.full_name,
      email: targetProfile.email,
    },
  });

  await admin
    .from("notifications")
    .insert({
      user_id: targetProfile.id,
      title: "Password akun diperbarui oleh Head of Media",
      message: `${profile.full_name} telah memperbarui password akun Anda. Gunakan password baru yang diberikan saat login berikutnya.`,
      type: "account_security",
      reference_type: "profile",
      reference_id: targetProfile.id,
    })
    .then(undefined, () => undefined);

  scheduleEmailDispatch(async () => {
    await notifyUserByEmailIfEnabled({
      supabaseAdmin: createAdminSupabaseClient(),
      userId: targetProfile.id,
      category: "security",
      subject: "[DinarKR] Password akun Anda telah diperbarui",
      title: "Password akun diperbarui oleh Head of Media",
      text: `${profile.full_name} telah memperbarui password akun DinarKR Media Workspace Anda. Silakan gunakan password baru yang disampaikan secara aman untuk login berikutnya.`,
      actionPath: "/login",
      ctaLabel: "Masuk ke Workspace",
      bypassPreferences: true,
    });
  });

  return {
    user_id: targetProfile.id,
    full_name: targetProfile.full_name,
    email: targetProfile.email,
  };
}
