import { expect, test } from "@playwright/test";

import { renderId } from "../support/lab";

/**
 * SSR: `/ssr/headers` is `force-dynamic`, so the server builds the document for
 * every request. Two requests that differ only in `User-Agent` must therefore
 * produce different HTML, and each response must echo its own header value.
 */
test.describe("SSR renders per request", () => {
  test("two User-Agents receive different documents from the same URL", async ({ request }) => {
    const alpha = await request.get("/ssr/headers", {
      headers: { "user-agent": "lab-e2e-alpha" },
    });
    const beta = await request.get("/ssr/headers", {
      headers: { "user-agent": "lab-e2e-beta" },
    });

    expect(alpha.status()).toBe(200);
    expect(beta.status()).toBe(200);
    expect(alpha.headers()["cache-control"] ?? "").toContain("no-store");

    const alphaHtml = await alpha.text();
    const betaHtml = await beta.text();

    expect(alphaHtml).toContain("lab-e2e-alpha");
    expect(alphaHtml).not.toContain("lab-e2e-beta");
    expect(betaHtml).toContain("lab-e2e-beta");
    expect(betaHtml).not.toContain("lab-e2e-alpha");

    const alphaRender = renderId(alphaHtml);
    const betaRender = renderId(betaHtml);
    expect(alphaRender).not.toBeNull();
    expect(betaRender).not.toBeNull();
    expect(alphaRender).not.toBe(betaRender);

    // The page also read the demo API on this request.
    expect(alphaHtml).toContain("Server rendering happens on every request");
  });

  test("the browser shows the User-Agent that the request carried", async ({ page }) => {
    const response = await page.goto("/ssr/headers");

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("SSR · headers");

    const userAgent = await page.evaluate(() => navigator.userAgent);
    const userAgentRow = page.getByRole("row").filter({ hasText: "user-agent" });
    await expect(userAgentRow).toContainText(userAgent);
  });
});
