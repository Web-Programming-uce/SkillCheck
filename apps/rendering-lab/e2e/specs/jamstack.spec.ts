import { expect, test } from "@playwright/test";

import { DEMO_API_URL, demoApiIsDown } from "../support/lab";

/**
 * Jamstack with the demo API stopped.
 *
 * The page is a file produced by `next build`; only its live block calls the
 * API, and it does so from the browser. With nothing listening on the API port
 * the file must still render and the block must show the build-time snapshot.
 */
test.describe("Jamstack serves the static file with the API off @api-off", () => {
  test("the demo API is really stopped for this run", async ({ request }) => {
    expect(await demoApiIsDown(request)).toBe(true);
  });

  test("the static part loads and the live block falls back to the snapshot", async ({ page }) => {
    const failedApiCalls: string[] = [];
    page.on("requestfailed", (request) => {
      if (request.url().startsWith(DEMO_API_URL)) {
        failedApiCalls.push(request.url());
      }
    });

    const response = await page.goto("/jamstack");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Jamstack · static file plus live API" }),
    ).toBeVisible();

    // The frozen part is in the HTML before any JavaScript runs.
    await expect(
      page.getByRole("heading", { name: "Static part (frozen at build time)" }),
    ).toBeVisible();
    await expect(page.locator("ul.links").first().locator("li")).toHaveCount(3);

    // The browser tries the API, fails, and the block shows the snapshot.
    await expect(page.getByTestId("live-fallback")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("live-fallback")).toContainText("Snapshot source:");
    await expect(page.getByTestId("live-fallback").locator("li")).toHaveCount(3);
    await expect(page.getByTestId("live-data")).toHaveCount(0);
    expect(failedApiCalls.length).toBeGreaterThan(0);
  });
});
