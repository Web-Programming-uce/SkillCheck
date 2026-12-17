import type { Metadata } from "next";
import Link from "next/link";

import { getArticlesAtBuildTime } from "@/lib/articles";

import { LiveTips } from "./live-tips";

/**
 * Jamstack route.
 *
 * Everything in this file is rendered by `next build` and served as a file, so
 * the page has no server at request time. The only live part is `LiveTips`,
 * which runs in the browser; when the demo API is stopped the static part still
 * loads and the live block falls back to the build-time snapshot.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Jamstack · static file plus live API",
  description:
    "The export build is served by Nginx; the page is a file and the live block is the browser calling the demo API.",
};

export default async function JamstackPage() {
  const { articles, error, fetchedAt } = await getArticlesAtBuildTime();

  return (
    <>
      <p className="meta">
        <Link href="/">Home</Link> / <code>/jamstack</code>{" "}
        <span className="badge">Jamstack</span>
      </p>

      <h1>Jamstack · static file plus live API</h1>
      <p className="lead">
        This HTML was produced by <code>next build</code> and is served as a file
        by Nginx on port <code>3101</code>. No Node process answers this request:
        the static part below is frozen, and only the <em>live block</em> calls
        the demo API — from the browser, not from a server.
      </p>

      <h2>Static part (frozen at build time)</h2>
      <table>
        <tbody>
          <tr>
            <th scope="row">Rendered by</th>
            <td>
              <code>next build</code>, mode{" "}
              <code>{String(process.env.RENDERING_MODE)}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">Snapshot captured</th>
            <td>
              <code>{fetchedAt}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">Snapshot source</th>
            <td>
              <code>{articles[0]?.source ?? "none"}</code>
            </td>
          </tr>
        </tbody>
      </table>

      <p>
        These {articles.length} titles were in the demo API when the build ran.
        They are text in the file, so they survive any API outage:
      </p>
      <ul className="links">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link href={`/ssg/${article.slug}`}>{article.title}</Link>
          </li>
        ))}
      </ul>
      {error ? (
        <p className="notice">
          Build-time note: {error}. The static part used the fallback list, so the
          build never needed a running service.
        </p>
      ) : null}

      <h2>Live block (browser only)</h2>
      <LiveTips
        snapshot={{
          titles: articles.map((article) => article.title),
          fetchedAt,
          source: articles[0]?.source ?? "fallback",
        }}
      />

      <h2>How to prove it</h2>
      <pre>
        <code>{`# 1. build the export and serve the folder as files (no Node at request time)
RENDERING_MODE=export NEXT_PUBLIC_DEMO_API_URL=http://127.0.0.1:4010 \\
  pnpm --dir apps/rendering-lab run build
python -m http.server 3101 --directory apps/rendering-lab/out

# 2. the static part responds with the API running or stopped
curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3101/jamstack/

# 3. stop the demo API and reload: the page still renders and the live block
#    shows the build-time snapshot instead of the live list`}</code>
      </pre>

      <p className="meta">
        In Docker the same folder is served by the <code>static</code> stage of
        <code> apps/rendering-lab/Dockerfile</code> (Nginx, <code>nginx.conf</code>)
        on port <code>3101</code>.
      </p>
    </>
  );
}
