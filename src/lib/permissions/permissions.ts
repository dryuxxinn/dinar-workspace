import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import {
  WORKFLOW_RULES,
  type WorkflowAction,
} from "@/lib/constants/workspace";
import type { ProfileRow, TaskStatus, UserRole } from "@/types/database.types";

export interface AuthContext {
  userId: string;
  profile: ProfileRow;
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
}

export function isHeadOfMediaRole(role: UserRole): boolean {
  return role === "head_of_media";
}

export function canPerformWorkflowAction(params: {
  role: UserRole;
  isAssigned: boolean;
  currentStatus: TaskStatus;
  action: WorkflowAction;
  feedback?: string | null;
}): { allowed: true; nextStatus: TaskStatus } | { allowed: false; code: "FORBIDDEN" | "WORKFLOW_CONFLICT" | "VALIDATION_ERROR"; message: string } {
  const rule = WORKFLOW_RULES[params.action];

  if (rule.headOnly && !isHeadOfMediaRole(params.role)) {
    return {
      allowed: false,
      code: "FORBIDDEN",
      message: "Hanya Head of Media yang diizinkan menjalankan aksi ini.",
    };
  }

  if (!rule.headOnly && !isHeadOfMediaRole(params.role) && !params.isAssigned) {
    return {
      allowed: false,
      code: "FORBIDDEN",
      message: "Hanya PIC yang ditugaskan atau Head of Media yang dapat menjalankan aksi ini.",
    };
  }

  if (!rule.allowedFrom.includes(params.currentStatus)) {
    return {
      allowed: false,
      code: "WORKFLOW_CONFLICT",
      message: `Aksi "${params.action}" tidak dapat dijalankan dari status "${params.currentStatus}".`,
    };
  }

  if (rule.requiresFeedback && (!params.feedback || params.feedback.trim().length === 0)) {
    return {
      allowed: false,
      code: "VALIDATION_ERROR",
      message: "Feedback revisi wajib diisi.",
    };
  }

  return { allowed: true, nextStatus: rule.nextStatus };
}

export async function requireAuthenticatedContext(): Promise<AuthContext> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Sesi tidak ditemukan atau telah berakhir. Silakan masuk kembali.",
      401
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    throw new AppError(
      "FORBIDDEN",
      "Profil pengguna belum terdaftar pada workspace.",
      403
    );
  }

  if (!profile.is_active) {
    throw new AppError(
      "FORBIDDEN",
      "Akun Anda saat ini berstatus nonaktif. Hubungi Head of Media.",
      403
    );
  }

  return {
    userId: user.id,
    profile,
    supabase,
  };
}

export function assertHeadOfMedia(profile: ProfileRow): void {
  if (!isHeadOfMediaRole(profile.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Tindakan ini hanya tersedia untuk Head of Media.",
      403
    );
  }
}
