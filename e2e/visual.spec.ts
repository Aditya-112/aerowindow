import { test, expect } from "@playwright/test";
const sizes = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "laptop", width: 1280, height: 800 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "phone", width: 390, height: 844 },
];
const pages = [
  ["Overview", "A better time to be outside."],
  ["Air quality map", "Every estimate has a source."],
  ["Compare grounds", "A number is only half the story."],
  ["Activity planner", "Good practice starts with good timing."],
  ["Plan request", "Tell us about your next session."],
  ["System transparency", "Nothing behind the numbers."],
];
test("dashboard fills wide screens and remains aligned after resizing", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Estimated PM2.5", { exact: true }),
  ).toBeVisible();
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
    { width: 4200, height: 2280 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(async () => {
      const shell = await page.locator(".main-shell").boundingBox();
      const content = await page.locator(".page-content").boundingBox();
      const map = await page.locator(".map-workspace").boundingBox();
      expect(shell).not.toBeNull();
      expect(content).not.toBeNull();
      expect(map).not.toBeNull();
      expect(Math.abs(content!.x - shell!.x)).toBeLessThan(2);
      expect(Math.abs(content!.width - shell!.width)).toBeLessThan(2);
      expect(map!.x - shell!.x).toBeLessThanOrEqual(48);
      expect(shell!.x + shell!.width - map!.x - map!.width).toBeLessThanOrEqual(
        48,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }).toPass();
    await page.screenshot({
      path: `test-results/screenshots/${test.info().project.name}/wide-${viewport.width}.png`,
      fullPage: true,
      scale: "css",
      animations: "disabled",
    });
  }
});
for (const size of sizes)
  test(`visual review ${size.name}`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(
      page.getByText("Estimated PM2.5", { exact: true }),
    ).toBeVisible();
    for (const [nav, title] of pages) {
      const menu = page.getByRole("button", {
        name: "Open navigation",
        exact: true,
      });
      if (await menu.isVisible()) await menu.click();
      await page.getByRole("button", { name: nav, exact: true }).click();
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      if (nav === "Overview" || nav === "Air quality map") {
        await page.locator(".leaflet-marker-icon").first().waitFor();
        await page
          .locator(".leaflet-tile-loaded")
          .first()
          .waitFor({ timeout: 8000 })
          .catch(() => {});
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `horizontal overflow on ${nav} at ${size.width}`,
      ).toBe(true);
      await page.screenshot({
        path: `test-results/screenshots/${test.info().project.name}/${size.name}-${nav.toLowerCase().replaceAll(" ", "-")}.png`,
        fullPage: true,
        scale: "css",
        animations: "disabled",
      });
      if (nav === "Activity planner") {
        await page
          .getByRole("button", {
            name: "Find my clear air window",
            exact: true,
          })
          .click();
        await expect(
          page.getByText("BEST MATCH", { exact: true }),
        ).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: `test-results/screenshots/${test.info().project.name}/${size.name}-activity-plan-result.png`,
          fullPage: true,
          animations: "disabled",
          scale: "css",
        });
      }
    }
    expect(pageErrors).toEqual([]);
  });
