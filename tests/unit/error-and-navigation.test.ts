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

  it("enforces role-based sidebar navigation and updated workspace labels", () => {
    const headNav = getVisibleNavItems("head_of_media");
    const creativeNav = getVisibleNavItems("creative");
    const marketingNav = getVisibleNavItems("marketing");

    // Head-only menus
    expect(headNav.some((i) => i.id === "approvals")).toBe(true);
    expect(creativeNav.some((i) => i.id === "approvals")).toBe(false);
    expect(marketingNav.some((i) => i.id === "approvals")).toBe(false);
    expect(headNav.some((i) => i.id === "templates")).toBe(true);
    expect(creativeNav.some((i) => i.id === "templates")).toBe(false);
    expect(marketingNav.some((i) => i.id === "templates")).toBe(false);
    expect(headNav.some((i) => i.id === "api-docs")).toBe(true);
    expect(creativeNav.some((i) => i.id === "api-docs")).toBe(false);
    expect(marketingNav.some((i) => i.id === "api-docs")).toBe(false);

    // Extra Asset menu visible to all roles including Marketing
    expect(headNav.find((i) => i.id === "assets")?.href).toBe("/assets");
    expect(creativeNav.find((i) => i.id === "assets")?.href).toBe("/assets");
    expect(marketingNav.find((i) => i.id === "assets")?.href).toBe("/assets");
    expect(marketingNav.find((i) => i.id === "assets")?.label).toBe("Asset");

    // Removed / merged menus
    expect(headNav.some((i) => i.id === "checklists")).toBe(false);
    expect(headNav.some((i) => i.id === "calendar")).toBe(false);

    // Updated labels
    expect(headNav.find((i) => i.id === "dashboard")?.label).toBe("Home");
    expect(headNav.find((i) => i.id === "tasks")?.label).toBe("Tugas produksi");
    expect(headNav.find((i) => i.id === "timeline")?.label).toBe("Timeline & Kalender");
    expect(headNav.find((i) => i.id === "team")?.label).toBe("Tim & load kerja");
    expect(creativeNav.find((i) => i.id === "activity")?.href).toBe("/activity");
  });

  it("evaluates overdue status accurately across active and terminal statuses", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "in_production", now)).toBe(true);
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "completed", now)).toBe(false);
    expect(isTaskOverdue("2026-11-27T12:00:00Z", "cancelled", now)).toBe(false);
    expect(isTaskOverdue("2026-11-29T12:00:00Z", "in_production", now)).toBe(false);
  });
});
