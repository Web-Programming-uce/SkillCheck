import type { Metadata } from "next";
import Link from "next/link";

import { getArticlesAtBuildTime } from "@/lib/articles";

/**
 * Export-build variant of `/ssr/headers` (selected by `pageExtensions` in
 * `next.config.ts`). A static export is a folder of files: there is no server
 * that could read headers per request, so this page documents the limitation
 * instead of pretending to render dynamically.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "SSR · headers (static export)",
  description:
    "Explains why per-request header rendering needs the server build.",
};

export default async function SsrHeadersStaticPage() {
  const { articles } = await getArticlesAtBuildTime();

  return (
    <>
      <h1>SSR · headers</h1>
      <p>
        <span className="badge">not available in a static export</span>
      </p>

      <p className="lead">
        This artifact was built with <code>output: &quot;export&quot;</code>, so
        it is a folder of static files served by Nginx. There is no Node process
        that could read the request headers, which is exactly what{" "}
        <code>/ssr/headers</code> needs.
      </p>

      <p className="notice">
        Run the <code>server</code> build and open{" "}
        <code>http://127.0.0.1:3100/ssr/headers</code> to see the real page: a
        server-rendered HTML whose User-Agent, timestamp and demo API data change
        on every request.
      </p>

      <h2>What the server build proves</h2>
      <pre>
        <code>{`curl -s -A "curl-alpha" http://127.0.0.1:3100/ssr/headers | grep -o "curl-alpha"
curl -s -A "curl-beta"  http://127.0.0.1:3100/ssr/headers | grep -o "curl-beta"`}</code>
      </pre>
      <p className="meta">
        Two different <code>User-Agent</code> values, two different responses.
        That is impossible to obtain from a file server.
      </p>

      <h2>Static routes that do exist here</h2>
      <ul className="links">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link href={`/ssg/${article.slug}`}>{article.title}</Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/">Back to the lab index</Link>
      </p>
    </>
  );
}
