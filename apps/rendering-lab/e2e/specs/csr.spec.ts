import { expect, test } from "@playwright/test";

import type { Tip } from "../support/lab";

/**
 * CSR with `page.route`, so the three states are deterministic.
 *
 * The component is a TanStack Query panel: it shows `loading` while the request
 * is in flight, `data` when the response arrives and `error` when the request
 * fails. The route handler below plays the demo API, so the spec does not depend
 * on what the real API contains.
 */

const TIPS: Tip[] = [
  {
    id: "e2e-tip-1",
    title: "Browser-only tip one",
    createdAt: "2026-12-15T00:00:00.000Z",
  },
  {
    id: "e2e-tip-2",
    title: "Browser-only tip two",
    createdAt: "2026-12-15T00:01:00.000Z",
  },
];

test.describe("CSR renders the three states in the browser", () => {
  test("loading, then data, from a response held by page.route", async ({ page, request }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await page.route("**/api/tips", async (route) => {
      await held;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tips: TIPS }),
      });
    });

    const shell = await request.get("/csr");
    const shellHtml = await shell.text();
    expect(shell.status()).toBe(200);
    // The document that leaves the server has the loading state and no tips.
    expect(shellHtml).toContain('data-state="loading"');
    expect(shellHtml).not.toContain("Browser-only tip one");

    await page.goto("/csr");
    await expect(page.getByTestId("csr-loading")).toBeVisible();

    release();

    await expect(page.getByTestId("csr-data")).toBeVisible();
    await expect(page.getByTestId("csr-data")).toContainText("2 tip(s)");
    await expect(page.getByTestId("csr-data")).toContainText("Browser-only tip one");
    await expect(page.getByTestId("csr-loading")).toHaveCount(0);
  });

  test("error, when page.route aborts the request", async ({ page }) => {
    await page.route("**/api/tips", (route) => route.abort("failed"));

    await page.goto("/csr");

    await expect(page.getByTestId("csr-error")).toBeVisible();
    await expect(page.getByTestId("csr-error")).toContainText(/failed to fetch|network|load failed/i);
    await expect(page.getByTestId("csr-data")).toHaveCount(0);
  });

  test("the error state recovers when the route allows the request again", async ({ page }) => {
    let fail = true;
    await page.route("**/api/tips", async (route) => {
      if (fail) {
        await route.abort("failed");
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ tips: TIPS }),
      });
    });

    await page.goto("/csr");
    await expect(page.getByTestId("csr-error")).toBeVisible();

    fail = false;
    await page.getByRole("button", { name: "Recover" }).click();

    await expect(page.getByTestId("csr-data")).toBeVisible();
    await expect(page.getByTestId("csr-data")).toContainText("Browser-only tip one");
  });
});
