import { describe, expect, it } from "vitest";
import { getVisibleNavItems } from "@/config/navigation";
import { AppError, handleApiError, mapPostgresError } from "@/lib/errors/app-error";
import { isTaskOverdue } from "@/lib/utils/format";

describe("Errors, Navigation, and Formatting Helpers", () => {
  it("maps PostgreSQL RPC errors into safe HTTP status codes without leaking SQL", () => {
    const forbidden = mapPostgresError({ code: "42501", message: "FORBIDDEN: role mismatch" });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.code).toBe("FORBIDDEN");

    const conflict = mapPostgresError({
      code: "P0001",
      message: "WORKFLOW_CONFLICT: Task must be in_review to approve.",
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe("WORKFLOW_CONFLICT");

    const unknown = mapPostgresError({
      code: "42P01",
      message: "relation secret_table does not exist",
    });
    expect(unknown.statusCode).toBe(500);
    expect(unknown.message).not.toContain("secret_table");
  });

  it("sets Retry-After header when handleApiError receives RATE_LIMITED AppError", async () => {
    const res = handleApiError(
      new AppError("RATE_LIMITED", "Terlalu banyak permintaan.", 429, 45)
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("45");
    const json = await res.json();
    expect(json.error.code).toBe("RATE_LIMITED");
  });

  it("shows Approval & QC only to Head of Media and exposes active operational routes", () => {
    const headNav = getVisibleNavItems("head_of_media");
    const creativeNav = getVisibleNavItems("creative");

    expect(headNav.some((i) => i.id === "approvals")).toBe(true);
    expect(creativeNav.some((i) => i.id === "approvals")).toBe(false);

    for (const navId of ["timeline", "templates", "checklists", "activity"] as const) {
      const headItem = headNav.find((i) => i.id === navId);
      const creativeItem = creativeNav.find((i) => i.id === navId);
      expect(headItem?.href).toBe(`/${navId}`);
      expect(headItem?.comingSoon).toBeFalsy();
      expect(creativeItem?.href).toBe(`/${navId}`);
    }
  });

  it("evaluates overdue status accurately across active and terminal statuses", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "in_production", now)).toBe(true);
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "completed", now)).toBe(false);
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "cancelled", now)).toBe(false);
    expect(isTaskOverdue("2026-11-29T12:00:00Z", "in_production", now)).toBe(false);
  });
});
