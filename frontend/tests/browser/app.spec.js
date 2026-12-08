import { test, expect } from "@playwright/test";
test("responsive layout, Hindi and reduced motion", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
    expect(heading.x).toBeGreaterThanOrEqual(0);
    expect(heading.x + heading.width).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: `test-results/home-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open account and settings" }).click();
  await page.getByRole("button", { name: "Switch to Hindi" }).click();
  await page.getByRole("button", { name: "बंद करें", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/home-hindi.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  expect(errors).toEqual([]);
});
test("guest triage, checklist persistence, clear, and print", async ({
  page,
}) => {
  await page.goto("/issue-finder");
  await page.getByRole("button", { name: "Property & housing" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "I have documents or a notice" })
    .click();
  await page.getByRole("button", { name: "See my starting point" }).click();
  await page.getByRole("link", { name: "Prepare for a conversation" }).click();
  await expect(
    page.getByText("Draft · Advocate review pending · No review date yet"),
  ).toBeVisible();
  const checkbox = page.getByRole("checkbox", {
    name: "Ownership or tenancy documents",
  });
  await checkbox.check();
  await page
    .getByRole("checkbox", { name: "Remember progress on this device" })
    .check();
  await page.reload();
  await expect(checkbox).toBeChecked();
  await page.getByRole("button", { name: "Clear checklist" }).click();
  await expect(checkbox).not.toBeChecked();
  await page.reload();
  await expect(checkbox).not.toBeChecked();
  await page.evaluate(() => {
    window.print = () => {
      window.__printed = true;
    };
  });
  await page.getByRole("button", { name: "Print / Save as PDF" }).click();
  expect(await page.evaluate(() => window.__printed)).toBe(true);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header")).toBeHidden();
  await expect(page.locator(".checklist")).toBeVisible();
});
test("uncertain topic offers human support and back/reset work", async ({
  page,
}) => {
  await page.goto("/issue-finder");
  await page.getByRole("button", { name: "I’m not sure" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "There may be an urgent deadline" })
    .click();
  await page.getByRole("button", { name: "See my starting point" }).click();
  await expect(
    page.getByRole("heading", { name: "Start with a conversation" }),
  ).toBeVisible();
  await expect(
    page.getByText("This tool cannot calculate", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Where are you in the process?" }),
  ).toBeVisible();
});
test("registration resumes chosen request and dashboard records it", async ({
  page,
  request,
}) => {
  const lawyer = await request.post("/api/register", {
    data: {
      name: "Browser Advocate",
      email: "browser-lawyer@example.com",
      password: "Password123",
      confirmPassword: "Password123",
      role: "lawyer",
      barNumber: "TEST-123",
      practiceArea: "Property Law",
      city: "Test City",
    },
  });
  const { user } = await lawyer.json();
  expect(lawyer.status()).toBe(201);
  await request.post(`/api/admin/lawyers/${user.id}/approve`, {
    headers: { "x-admin-token": "browser-test-admin" },
  });
  await page.goto("/lawyers");
  await page.getByRole("button", { name: "Request a consultation" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByLabel("Full name").fill("Browser Client");
  await page.getByLabel("Email address").fill("browser-client@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Password123");
  await page.getByLabel("Confirm password").fill("Password123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("heading", { name: "Contact Browser Advocate" }),
  ).toBeVisible();
  await page
    .getByLabel("What would you like to discuss?")
    .fill("Preparing for a property conversation.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send request", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Request sent." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View my requests" }).click();
  await expect(
    page.getByText("Preparing for a property conversation."),
  ).toBeVisible();
  await expect(
    page.getByRole("article").getByText("Pending", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open account and settings" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.getByRole("heading", { name: "Your conversations, in one place." }),
  ).toBeVisible();
});
test("errors, no results, keyboard dialog and mobile pages", async ({
  page,
}) => {
  await page.goto("/lawyers?city=NoSuchCity");
  await expect(
    page.getByRole("heading", { name: "No advocates to show yet." }),
  ).toBeVisible();
  await page.route("**/api/lawyers*", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/lawyers*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "No advocates to show yet." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Log in", exact: true }),
  ).toBeFocused();
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of [
    "/lawyers",
    "/guides",
    "/guides/property",
    "/issue-finder",
    "/legal-aid",
    "/privacy",
    "/dashboard",
  ]) {
    await page.goto(route);
    await page.waitForTimeout(150);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route,
    ).toBe(true);
  }
  await page.goto("/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
