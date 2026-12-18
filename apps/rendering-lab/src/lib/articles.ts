/**
 * Build-time content for `/ssg/[slug]`.
 *
 * The slugs are read from the demo API while `next build` runs; if the API is
 * not reachable (or returns fewer than three usable titles) the module falls
 * back to a fixed list, so the build never depends on a running service and the
 * three static pages always exist.
 */

import { fetchTips } from "./demo-api";

export type ArticleSource = "demo-api" | "fallback";

export type Article = {
  slug: string;
  title: string;
  summary: string;
  source: ArticleSource;
};

export const FALLBACK_ARTICLES: Article[] = [
  {
    slug: "server-rendering-happens-on-every-request",
    title: "Server rendering happens on every request",
    summary:
      "The SSR route builds its HTML per request, so two requests can differ.",
    source: "fallback",
  },
  {
    slug: "static-generation-happens-once-at-build-time",
    title: "Static generation happens once, at build time",
    summary:
      "The SSG routes are rendered by next build and served as files afterwards.",
    source: "fallback",
  },
  {
    slug: "incremental-regeneration-happens-in-the-background",
    title: "Incremental regeneration happens in the background",
    summary:
      "ISR keeps a cached page and refreshes it after the revalidation window.",
    source: "fallback",
  },
];

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export type ArticlesResult = {
  articles: Article[];
  error: string | null;
  fetchedAt: string;
};

let buildCache: ArticlesResult | null = null;

/**
 * Reads the demo API once per build. `generateStaticParams` and the page body
 * share the same result, so `next build` logs a single read per build.
 */
export async function getArticlesAtBuildTime(): Promise<ArticlesResult> {
  if (process.env.NODE_ENV === "production" && buildCache) {
    return buildCache;
  }

  const fetchedAt = new Date().toISOString();
  const { tips, error } = await fetchTips({ cache: "force-cache" });

  const seen = new Set<string>();
  const articles: Article[] = [];

  for (const tip of tips) {
    const slug = slugify(tip.title) || `tip-${tip.id.slice(0, 8)}`;
    if (seen.has(slug)) {
      continue;
    }
    seen.add(slug);
    articles.push({
      slug,
      title: tip.title,
      summary: `Captured from the demo API while next build ran · tip created ${tip.createdAt}`,
      source: "demo-api",
    });
    if (articles.length === 3) {
      break;
    }
  }

  const result: ArticlesResult =
    articles.length === 3
      ? { articles, error: null, fetchedAt }
      : {
          articles: FALLBACK_ARTICLES,
          error:
            error ?? `demo API returned ${articles.length} usable tip(s), used the fallback list`,
          fetchedAt,
        };

  if (process.env.NODE_ENV === "production") {
    buildCache = result;
  }

  return result;
}
