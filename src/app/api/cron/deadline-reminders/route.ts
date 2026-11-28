import { timingSafeEqual } from "node:crypto";
import { runDeadlineRemindersJob } from "@/features/notifications";
import { AppError, handleApiError } from "@/lib/errors/app-error";

function verifyBearerSecret(request: Request): void {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured || configured.includes("your-")) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "CRON_SECRET belum dikonfigurasi pada server.",
      503
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) {
    throw new AppError(
      "UNAUTHORIZED",
      "Header Authorization Bearer diperlukan untuk endpoint cron.",
      401
    );
  }

  const provided = authHeader.slice(prefix.length).trim();
  const expectedBuf = Buffer.from(configured, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (
    expectedBuf.length !== providedBuf.length ||
    !timingSafeEqual(expectedBuf, providedBuf)
  ) {
    throw new AppError("UNAUTHORIZED", "Token cron tidak valid.", 401);
  }
}

export async function GET(request: Request) {
  try {
    verifyBearerSecret(request);
    const summary = await runDeadlineRemindersJob();
    return Response.json(
      {
        data: summary,
        meta: {
          message: "Pengecekan pengingat deadline H-1 selesai dijalankan.",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
