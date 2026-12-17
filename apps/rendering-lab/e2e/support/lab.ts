/**
 * Shared constants and parsers for the rendering lab specs.
 *
 * Everything here reads the HTML the way a browser would see it, so a spec can
 * assert on the server response and on the rendered page with the same values.
 */

export const LAB_PORT = Number(process.env.E2E_LAB_PORT ?? 3100);
export const DEMO_API_PORT = Number(process.env.E2E_DEMO_API_PORT ?? 4010);

export const LAB_URL = `http://127.0.0.1:${LAB_PORT}`;
export const DEMO_API_URL = `http://127.0.0.1:${DEMO_API_PORT}`;

/** The three slugs `apps/rendering-lab/src/lib/articles.ts` always produces. */
export const SSG_SLUGS = [
  "server-rendering-happens-on-every-request",
  "static-generation-happens-once-at-build-time",
  "incremental-regeneration-happens-in-the-background",
] as const;

export type Tip = {
  id: string;
  title: string;
  createdAt: string;
};

/** `Tips in the API: <strong>7</strong>` on the ISR page. */
export function tipCount(html: string): number {
  const match = html.match(/Tips in the API:\s*<strong>(\d+)<\/strong>/);
  if (!match) {
    throw new Error("The ISR page did not expose the tip count.");
  }
  return Number(match[1]);
}

/** `render 1f0c…` badge on the SSR page. React may split the text node. */
export function renderId(html: string): string | null {
  const match = html.match(
    /render (?:<!-- -->)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/,
  );
  return match?.[1] ?? null;
}

/** `Data read at` row on the SSG page. */
export function dataReadAt(html: string): string | null {
  const match = html.match(/Data read at<\/th>\s*<td>\s*<code>([^<]+)<\/code>/);
  return match?.[1] ?? null;
}

/** Reads the demo API directly, bypassing the lab. */
export async function listTips(
  request: import("@playwright/test").APIRequestContext,
): Promise<Tip[]> {
  const response = await request.get(`${DEMO_API_URL}/api/tips`);
  if (response.status() !== 200) {
    throw new Error(`GET ${DEMO_API_URL}/api/tips answered HTTP ${response.status()}.`);
  }
  const payload = (await response.json()) as { tips?: unknown };
  if (!Array.isArray(payload.tips)) {
    throw new Error("The demo API returned an unexpected payload.");
  }
  return payload.tips as Tip[];
}

/**
 * Tells whether the demo API is listening. The specs that expect an outage call
 * this first, so a failure reads "the API was up" instead of a confusing 200.
 */
export async function demoApiIsDown(
  request: import("@playwright/test").APIRequestContext,
): Promise<boolean> {
  try {
    const response = await request.get(`${DEMO_API_URL}/health`, { timeout: 3_000 });
    return response.status() >= 500;
  } catch {
    return true;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
