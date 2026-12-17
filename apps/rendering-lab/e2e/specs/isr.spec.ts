import { expect, test } from "@playwright/test";

import { DEMO_API_URL, listTips, sleep, tipCount } from "../support/lab";

/**
 * ISR before and after mutating the data.
 *
 * `/isr/[id]` sets `revalidate = 10`. The test caches the page, adds a tip
 * through the demo API, checks that the cache still serves the old document,
 * then waits past the window and polls until the regenerated page shows the new
 * tip. No rebuild happens at any point: the lab was built once by the CI job.
 *
 * The initial count is not compared with the API on purpose: the ISR and fetch
 * caches live in `.next/cache` and a repeated local run may start from a page
 * cached by the previous run. The unique title is what proves regeneration.
 */
test.describe("ISR regenerates after the window", () => {
  test("a tip added after the first render appears without a rebuild", async ({ request }) => {
    test.setTimeout(90_000);

    const tips = await listTips(request);
    expect(tips.length).toBeGreaterThan(0);
    const id = tips[0].id;

    const first = await request.get(`/isr/${id}`);
    expect(first.status()).toBe(200);
    const firstHtml = await first.text();
    const beforeCount = tipCount(firstHtml);
    expect(Number.isInteger(beforeCount)).toBe(true);
    expect(firstHtml).toContain(tips[0].title);

    const title = `E2E tip added at ${new Date().toISOString()}`;
    const created = await request.post(`${DEMO_API_URL}/api/tips`, { data: { title } });
    expect(created.status()).toBe(201);

    // Inside the 10-second window the cache must still serve the old document.
    const stale = await request.get(`/isr/${id}`);
    expect(stale.status()).toBe(200);
    const staleHtml = await stale.text();
    expect(staleHtml).not.toContain(title);
    expect(tipCount(staleHtml)).toBe(beforeCount);

    // Past the window: the first request serves the stale page and triggers the
    // background regeneration, the next ones show the new content.
    await sleep(11_000);

    await expect
      .poll(
        async () => {
          const response = await request.get(`/isr/${id}`);
          const html = await response.text();
          return html.includes(title) ? tipCount(html) : -1;
        },
        { timeout: 20_000, intervals: [500, 1_000, 2_000] },
      )
      .toBe(tips.length + 1);

    const regenerated = await request.get(`/isr/${id}`);
    const regeneratedHtml = await regenerated.text();
    expect(regeneratedHtml).toContain(title);
    expect(tipCount(regeneratedHtml)).toBe(tips.length + 1);
    // Printed so the CI log shows the numbers the assertion used.
    console.log(
      `ISR ${id}: before=${beforeCount}, stale=${beforeCount}, after=${tipCount(regeneratedHtml)}, api=${tips.length}`,
    );
  });
});
