import { test, expect } from "@playwright/test";
async function navigate(page: import("@playwright/test").Page, name: string) {
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name, exact: true }).click();
}
test("dashboard uses backend evidence and switches grounds", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("DEMO WORKSPACE")).toBeVisible();
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Plan an activity", exact: true }),
  ).toBeInViewport();
  await page.getByLabel("Selected ground").selectOption("park");
  await expect(page.getByLabel("Selected ground")).toHaveValue("park");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/screenshots/dashboard-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("compares selected grounds and inspects reliability", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Compare grounds");
  await expect(page.getByText("Choose grounds to compare")).toBeVisible();
  await page
    .getByRole("button", { name: "Inspect reliability" })
    .nth(1)
    .click();
  await expect(
    page.getByRole("heading", { name: "Follow the evidence" }),
  ).toBeVisible();
  await page.getByLabel("Simulated observation age").fill("5");
  await expect(page.getByText("5.0 hours")).toBeVisible();
  await page
    .getByRole("checkbox", { name: "DDA District Park", exact: true })
    .uncheck();
  await expect(page.locator(".compare-card")).toHaveCount(2);
});
test("generates windows and refuses insufficient travel coverage", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Activity planner");
  await page.getByRole("button", { name: "Find my clear air window" }).click();
  await expect(page.getByText("BEST MATCH", { exact: true })).toBeVisible();
  await expect(page.locator(".result-card")).toHaveCount(3);
  await page.getByLabel("Max travel distance").selectOption("0");
  await page.getByRole("button", { name: "Find my clear air window" }).click();
  await expect(
    page.getByRole("heading", { name: "Let’s keep this session indoors." }),
  ).toBeVisible();
  await expect(page.getByText("Outside travel limit").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("plan requests identify missing details", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Plan request");
  await page.getByLabel("Describe your session").fill("Plan cricket tomorrow");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByText("Check your request", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Describe your session")
    .fill(
      "Find a 90-minute football practice window tomorrow near NSUT between 6 AM and 10 AM.",
    );
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/Football · .*90 min/)).toBeVisible();
});
test("what-if controls call the real full simulation engine", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Compare grounds");
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/simulate") &&
      r.request().postDataJSON()?.concentration === 300,
  );
  await page.getByLabel("Simulated station pollution").fill("300");
  const result = await (await response).json();
  expect(result.simulated).toBe(true);
  expect(result.after.estimate.value).not.toBe(result.before.estimate.value);
  await expect(page.getByText("Local PM2.5:")).toBeVisible();
});
test("retains previous windows when constraints change", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Activity planner");
  await page.getByRole("button", { name: "Find my clear air window" }).click();
  await expect(page.getByText("BEST MATCH", { exact: true })).toBeVisible();
  await page.getByLabel("Duration", { exact: true }).selectOption("1");
  await expect(
    page.getByText("Constraints changed.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".result-card")).toHaveCount(3);
});
test("simulation presets can reject insufficient evidence", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Compare grounds");
  await page
    .getByRole("button", { name: "Insufficient evidence", exact: true })
    .click();
  await expect(page.locator(".simulation-rank")).toContainText(
    "No eligible outdoor window",
  );
  await page
    .getByRole("button", { name: "Fresh & nearby", exact: true })
    .click();
  await expect(page.locator(".simulation-rank .rank-index")).toHaveCount(3);
});
test("command menu and contextual plan requests work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search pages or grounds").fill("District");
  await page
    .getByRole("button", { name: "DDA District Park", exact: true })
    .click();
  await expect(page.getByLabel("Selected ground", { exact: true })).toHaveValue(
    "park",
  );
  await page.getByRole("button", { name: "Open plan request" }).click();
  await page
    .getByLabel("Describe your session", { exact: true })
    .fill("Plan cricket tomorrow");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Check your request",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close request", exact: true })
    .click();
  await expect(page.locator(".plan-request-overlay")).toHaveCount(0);
});

test("saves a 90-minute plan and exports a calendar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Estimated PM2.5")).toBeVisible();
  await navigate(page, "Activity planner");
  await page.getByLabel("Duration", { exact: true }).selectOption("1.5");
  await page.getByRole("button", { name: "Find my clear air window" }).click();
  await page.getByRole("button", { name: "Save plan", exact: true }).click();
  await expect(page.getByText("Plan saved.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Saved plans \(/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("Download calendar event (.ics)").click();
  expect((await download).suggestedFilename()).toBe("AeroWindow.ics");
});
