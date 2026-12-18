import { expect, test } from "@playwright/test";

import {
  dataReadAt,
  DEMO_API_URL,
  demoApiIsDown,
  SSG_SLUGS,
} from "../support/lab";

/**
 * SSG with the demo API stopped.
 *
 * The pages were rendered by `next build`, so they must keep answering with
 * their build-time HTML while nothing listens on the demo API port. The run that
 * executes this file sets `E2E_DEMO_API=off`, which removes the demo API from
 * the Playwright web servers.
 */
test.describe("SSG survives an API outage @api-off", () => {
  test("the demo API is really stopped for this run", async ({ request }) => {
    expect(await demoApiIsDown(request)).toBe(true);
  });

  test("the three static pages return their build-time HTML", async ({ request }) => {
    const startedAt = Date.now();

    for (const slug of SSG_SLUGS) {
      const response = await request.get(`/ssg/${slug}`);
      expect(response.status(), slug).toBe(200);

      const html = await response.text();
      expect(html, slug).toContain("Build time, then served as a file");

      const readAt = dataReadAt(html);
      expect(readAt, `${slug} exposes the build-time read`).not.toBeNull();
      // The data was read while `next build` ran, before this test started.
      expect(Date.parse(readAt as string), slug).toBeLessThan(startedAt);
    }
  });

  test("unknown slugs stay a 404 instead of rendering on demand", async ({ request }) => {
    const response = await request.get("/ssg/not-a-real-slug");
    expect(response.status()).toBe(404);
  });

  test("the page loads in the browser without calling the API", async ({ page }) => {
    const apiCalls: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(DEMO_API_URL)) {
        apiCalls.push(request.url());
      }
    });

    const response = await page.goto(`/ssg/${SSG_SLUGS[1]}`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Static generation happens once, at build time",
    );
    expect(apiCalls).toEqual([]);
  });
});
