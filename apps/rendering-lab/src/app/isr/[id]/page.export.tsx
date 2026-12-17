import type { Metadata } from "next";
import Link from "next/link";

import { getArticlesAtBuildTime } from "@/lib/articles";

/**
 * Export-build variant of `/isr/[id]` (selected by `pageExtensions` in
 * `next.config.ts`). ISR needs a server that can regenerate a cached page, so a
 * static export only carries this explanation and one prerendered id.
 *
 * `generateStaticParams` is mandatory here: `output: "export"` refuses dynamic
 * routes without it.
 */
export const dynamicParams = false;

export const metadata: Metadata = {
  title: "ISR · tip (static export)",
  description: "Explains why incremental regeneration needs the server build.",
};

export function generateStaticParams() {
  return [{ id: "first" }];
}

export default async function IsrStaticPage() {
  const { articles } = await getArticlesAtBuildTime();

  return (
    <>
      <h1>ISR · tip</h1>
      <p>
        <span className="badge">not available in a static export</span>
      </p>

      <p className="lead">
        Incremental regeneration needs a running server: it keeps a cached HTML
        and replaces it in the background. This artifact is a folder of files
        served by Nginx, so the page can only be prerendered once.
      </p>

      <p className="notice">
        Run the <code>server</code> build and open{" "}
        <code>http://127.0.0.1:3100/isr/first</code> to see the real page: it
        caches for ten seconds, then follows the demo API without a rebuild.
      </p>

      <h2>What the server build proves</h2>
      <pre>
        <code>{`curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"
curl -s -X POST http://127.0.0.1:4010/api/tips \\
  -H "content-type: application/json" -d '{"title":"Added while ISR is warm"}'
sleep 11
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"   # stale
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"   # regenerated`}</code>
      </pre>

      <h2>Pages that do work here</h2>
      <ul className="links">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link href={`/ssg/${article.slug}`}>{article.title}</Link>
          </li>
        ))}
        <li>
          <Link href="/csr">/csr</Link> (client-side data still works, because the
          browser fetches it)
        </li>
      </ul>
      <p>
        <Link href="/">Back to the lab index</Link>
      </p>
    </>
  );
}
