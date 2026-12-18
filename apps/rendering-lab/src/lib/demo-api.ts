/**
 * Server-side client for the lab demo API.
 *
 * Only Server Components and Route Handlers use it: the browser calls the demo
 * API directly from `/csr`. Every call has to be able to fail, because the
 * acceptance criteria include running with the demo API stopped.
 */

export type Tip = {
  id: string;
  title: string;
  createdAt: string;
};

export type TipsResult = {
  tips: Tip[];
  error: string | null;
};

export type FetchTipsOptions = {
  /**
   * `no-store` for per-request reads (SSR), `force-cache` for reads that are
   * supposed to happen once, at build time (SSG).
   */
  cache?: "no-store" | "force-cache" | "default";
  /**
   * Fetch-level revalidation window, in seconds. Used by the ISR route: the
   * value is baked into the page cache and the data is refreshed in the
   * background after it expires.
   */
  revalidateSeconds?: number;
  timeoutMs?: number;
};

export const DEMO_API_URL = (
  process.env.DEMO_API_URL ?? "http://127.0.0.1:4010"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT_MS = 1500;

/** Next.js adds `next` to the standard `RequestInit`. */
type LabFetchInit = RequestInit & { next?: { revalidate?: number } };

export async function fetchTips(
  options: FetchTipsOptions = {},
): Promise<TipsResult> {
  const {
    cache = "no-store",
    revalidateSeconds,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const init: LabFetchInit = {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    ...(revalidateSeconds === undefined
      ? { cache }
      : { next: { revalidate: revalidateSeconds } }),
  };

  try {
    const response = await fetch(`${DEMO_API_URL}/api/tips`, init);

    if (!response.ok) {
      return { tips: [], error: `demo API answered HTTP ${response.status}` };
    }

    const payload: unknown = await response.json();
    const tips =
      typeof payload === "object" && payload !== null && "tips" in payload
        ? (payload as { tips: unknown }).tips
        : undefined;

    if (!Array.isArray(tips)) {
      return { tips: [], error: "demo API returned an unexpected payload" };
    }

    return { tips: tips as Tip[], error: null };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      tips: [],
      error: `demo API unreachable at ${DEMO_API_URL} (${reason})`,
    };
  }
}
