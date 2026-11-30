import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";
import { createRequestCache } from "@/lib/utils/request-cache";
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

export type WorkspaceAuthState =
  | { status: "unauthenticated" }
  | { status: "missing_profile"; userId: string }
  | { status: "inactive"; profile: ProfileRow }
  | { status: "authenticated"; context: AuthContext };

export function isHeadOfMediaRole(role: UserRole): boolean {
  return role === "head_of_media";
}

export function isMarketingRole(role: UserRole): boolean {
  return role === "marketing";
}

export function canPerformWorkflowAction(params: {
  role: UserRole;
  isAssigned: boolean;
  currentStatus: TaskStatus;
  action: WorkflowAction;
  feedback?: string | null;
}):
  | { allowed: true; nextStatus: TaskStatus }
  | {
      allowed: false;
      code: "FORBIDDEN" | "WORKFLOW_CONFLICT" | "VALIDATION_ERROR";
      message: string;
    } {
  if (isMarketingRole(params.role)) {
    return {
      allowed: false,
      code: "FORBIDDEN",
      message:
        "Akun Marketing hanya memiliki akses monitoring (hanya lihat) dan tidak dapat mengubah status tugas.",
    };
  }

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
      message:
        "Hanya PIC yang ditugaskan atau Head of Media yang dapat menjalankan aksi ini.",
    };
  }

  if (!rule.allowedFrom.includes(params.currentStatus)) {
    return {
      allowed: false,
      code: "WORKFLOW_CONFLICT",
      message: `Aksi "${params.action}" tidak dapat dijalankan dari status "${params.currentStatus}".`,
    };
  }

  if (
    rule.requiresFeedback &&
    (!params.feedback || params.feedback.trim().length === 0)
  ) {
    return {
      allowed: false,
      code: "VALIDATION_ERROR",
      message: "Feedback revisi wajib diisi.",
    };
  }

  return { allowed: true, nextStatus: rule.nextStatus };
}

/**
 * Request-memoized auth + profile lookup shared across layout, pages, and services
 * so auth.getUser() and profiles lookup execute at most once per HTTP request.
 */
export const getWorkspaceAuthState = createRequestCache(
  async (): Promise<WorkspaceAuthState> => {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { status: "unauthenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { status: "missing_profile", userId: user.id };
    }

    if (!profile.is_active) {
      return { status: "inactive", profile };
    }

    return {
      status: "authenticated",
      context: {
        userId: user.id,
        profile,
        supabase,
      },
    };
  }
);

export async function requireAuthenticatedContext(): Promise<AuthContext> {
  const state = await getWorkspaceAuthState();

  if (state.status === "unauthenticated") {
    throw new AppError(
      "UNAUTHORIZED",
      "Sesi tidak ditemukan atau telah berakhir. Silakan masuk kembali.",
      401
    );
  }

  if (state.status === "missing_profile") {
    throw new AppError(
      "FORBIDDEN",
      "Profil pengguna belum terdaftar pada workspace.",
      403
    );
  }

  if (state.status === "inactive") {
    throw new AppError(
      "FORBIDDEN",
      "Akun Anda saat ini berstatus nonaktif. Hubungi Head of Media.",
      403
    );
  }

  return state.context;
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

export function assertCanWriteWorkspace(profile: ProfileRow): void {
  if (isMarketingRole(profile.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Akun Marketing hanya memiliki akses monitoring (hanya lihat) dan tidak dapat mengubah data workspace.",
      403
    );
  }
}
