import { ZodError } from "zod";

export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "WORKFLOW_CONFLICT"
  | "RATE_LIMITED"
  | "DATABASE_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_SERVER_ERROR";

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public statusCode: number = 500,
    public retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function mapPostgresError(error: {
  code?: string;
  message?: string;
}): AppError {
  const msg = error.message ?? "";

  if (msg.startsWith("UNAUTHORIZED:")) {
    return new AppError("UNAUTHORIZED", "Autentikasi diperlukan untuk mengakses resource ini.", 401);
  }
  if (msg.startsWith("FORBIDDEN:") || error.code === "42501") {
    return new AppError("FORBIDDEN", "Anda tidak memiliki izin untuk melakukan tindakan ini.", 403);
  }
  if (msg.startsWith("NOT_FOUND:") || error.code === "P0002" || error.code === "PGRST116") {
    return new AppError("NOT_FOUND", "Data yang diminta tidak ditemukan.", 404);
  }
  if (msg.startsWith("WORKFLOW_CONFLICT:") || error.code === "P0001") {
    const cleanMessage = msg.replace(/^WORKFLOW_CONFLICT:\s*/, "") || "Transisi status workflow tidak valid.";
    return new AppError("WORKFLOW_CONFLICT", cleanMessage, 409);
  }
  if (msg.startsWith("VALIDATION_ERROR:") || error.code === "22023" || error.code === "23514") {
    const cleanMessage = msg.replace(/^VALIDATION_ERROR:\s*/, "") || "Data input tidak memenuhi aturan validasi.";
    return new AppError("VALIDATION_ERROR", cleanMessage, 422);
  }
  if (error.code === "23505") {
    return new AppError("WORKFLOW_CONFLICT", "Data duplikat terdeteksi pada operasi ini.", 409);
  }

  return new AppError("DATABASE_ERROR", "Terjadi kendala saat memproses data di server.", 500);
}

export function handleApiError(error: unknown): Response {
  if (error instanceof AppError) {
    const headers: Record<string, string> = {};
    if (error.retryAfterSeconds && error.retryAfterSeconds > 0) {
      headers["Retry-After"] = String(Math.ceil(error.retryAfterSeconds));
    }

    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.statusCode, headers }
    );
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    const field = firstIssue?.path?.join(".");
    const message = field
      ? `Input "${field}" tidak valid: ${firstIssue.message}`
      : firstIssue?.message ?? "Data request tidak valid.";

    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message,
        },
      },
      { status: 422 }
    );
  }

  if (error instanceof SyntaxError) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Format JSON pada body request tidak valid.",
        },
      },
      { status: 400 }
    );
  }

  console.error("[API Error]", error instanceof Error ? error.name : "UnknownError");

  return Response.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Terjadi kesalahan internal pada server.",
      },
    },
    { status: 500 }
  );
}
