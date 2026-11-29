import { expect, test } from "@playwright/test";

const SAMPLE_UUID = "00000000-0000-4000-8000-000000000001";

test.describe("Login UI, Theme, Responsive & Dialog Accessibility", () => {
  test("renders login page with working theme toggle, password toggle, and Escape-dismissible dialog", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const emailInput = page.getByLabel(/email/i);
    const passwordInput = page.locator('input[type="password"]').first();
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();

    // Show/hide password toggle
    const showBtn = page.getByRole("button", { name: /tampilkan/i });
    await showBtn.click();
    await expect(page.getByRole("button", { name: /sembunyikan/i })).toBeVisible();

    // Light / Dark theme toggle
    const themeToggle = page.getByRole("button", { name: /mode|tema/i }).first();
    const initialTheme = await page.locator("html").getAttribute("data-theme");
    await themeToggle.click();
    const nextTheme = await page.locator("html").getAttribute("data-theme");
    expect(nextTheme).not.toBe(initialTheme);

    // Native <dialog> keyboard Escape close
    await page.getByRole("button", { name: /lupa password/i }).click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("maintains zero horizontal overflow on 375x812 mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  });
});

test.describe("Negative Authentication & Authorization Checks", () => {
  for (const protectedPath of [
    "/dashboard",
    "/approvals",
    "/team",
    "/checklists",
    "/activity",
  ]) {
    test(`redirects unauthenticated visitor from ${protectedPath} to /login`, async ({
      page,
    }) => {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("rejects unauthenticated requests to sensitive mutation & cron APIs", async ({
    request,
  }) => {
    const approveRes = await request.post(`/api/tasks/${SAMPLE_UUID}/approve`, {
      data: {},
    });
    expect([401, 503]).toContain(approveRes.status());

    const teamCreateRes = await request.post("/api/team/members", {
      data: {
        full_name: "Unauthorized Actor",
        email: "unauth@dinarkr.internal",
        role: "creative",
        password: "Password123!",
      },
    });
    expect([401, 503]).toContain(teamCreateRes.status());

    const passwordResetRes = await request.post(
      `/api/team/members/${SAMPLE_UUID}/password`,
      {
        data: {
          new_password: "NewPassword123!",
          confirm_password: "NewPassword123!",
        },
      }
    );
    expect([401, 503]).toContain(passwordResetRes.status());

    const cronRes = await request.get("/api/cron/deadline-reminders");
    expect([401, 503]).toContain(cronRes.status());

    const testEmailRes = await request.post("/api/notifications/test-email");
    expect([401, 503]).toContain(testEmailRes.status());

    const openApiRes = await request.get("/api/openapi");
    expect([401, 503]).toContain(openApiRes.status());

    const brandingPatchRes = await request.patch("/api/workspace-settings", {
      data: {
        workspace_name: "Unauthorized",
        workspace_subtitle: "Test",
        tagline: "Test",
        team_hub_label: "Test",
      },
    });
    expect([401, 503]).toContain(brandingPatchRes.status());
  });
});

test.describe("Authenticated Workspace Smoke (optional env-gated)", () => {
  const email = process.env.E2E_HEAD_EMAIL;
  const password = process.env.E2E_HEAD_PASSWORD;

  test.skip(
    !email || !password,
    "Set E2E_HEAD_EMAIL and E2E_HEAD_PASSWORD to run authenticated smoke tests."
  );

  test("Head of Media can log in and visit core workspace routes", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.locator('input[type="password"]').first().fill(password!);
    await page.getByRole("button", { name: /masuk/i }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    for (const route of [
      "/tasks",
      "/projects",
      "/approvals",
      "/team",
      "/checklists",
      "/activity",
      "/settings",
    ]) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });
});
