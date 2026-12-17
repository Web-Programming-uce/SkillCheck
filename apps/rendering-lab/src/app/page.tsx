import Link from "next/link";

import { getArticlesAtBuildTime } from "@/lib/articles";

const routes = [
  {
    path: "/ssr/headers",
    mode: "SSR",
    runtime: "Server, per request",
    implementedBy: "SK-102",
    href: "/ssr/headers",
  },
  {
    path: "/ssg/[slug]",
    mode: "SSG",
    runtime: "Build time",
    implementedBy: "SK-102",
    href: null,
  },
  {
    path: "/isr/[id]",
    mode: "ISR",
    runtime: "Server, revalidated",
    implementedBy: "SK-103",
    href: "/isr/first",
  },
  {
    path: "/csr",
    mode: "CSR",
    runtime: "Browser",
    implementedBy: "SK-103",
    href: "/csr",
  },
  {
    path: "/jamstack",
    mode: "Jamstack",
    runtime: "Static file + browser",
    implementedBy: "SK-104",
    href: "/jamstack",
  },
  {
    path: "/legacy/gssp",
    mode: "SSR (Pages Router)",
    runtime: "Server, per request",
    implementedBy: "SK-104",
    href: "/legacy/gssp",
  },
];

export const dynamic = "force-static";

export default async function HomePage() {
  const renderingMode = process.env.RENDERING_MODE ?? "server";
  const { articles, error } = await getArticlesAtBuildTime();

  return (
    <>
      <h1>Rendering lab</h1>
      <p className="lead">
        Build mode: <code>{renderingMode}</code>. The same code base produces a
        server build (SSR, ISR) and a static export (Jamstack).
      </p>

      <table>
        <thead>
          <tr>
            <th scope="col">Route</th>
            <th scope="col">Strategy</th>
            <th scope="col">Runs in</th>
            <th scope="col">Delivered by</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((route) => (
            <tr key={route.path}>
              <td>
                {route.href ? (
                  <Link href={route.href}>
                    <code>{route.path}</code>
                  </Link>
                ) : (
                  <code>{route.path}</code>
                )}
              </td>
              <td>{route.mode}</td>
              <td>{route.runtime}</td>
              <td className="status">{route.implementedBy}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Static pages generated from the demo API</h2>
      <p>
        <code>generateStaticParams</code> read {articles.length} slugs while the
        build ran (source: <code>{articles[0]?.source ?? "none"}</code>). Each
        page below was rendered once, then served as a file.
      </p>
      <ul className="links">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link href={`/ssg/${article.slug}`}>{article.title}</Link>{" "}
            <span className="meta">
              · <code>{article.slug}</code>
            </span>
          </li>
        ))}
      </ul>
      {error ? (
        <p className="notice">
          Demo API note: {error}. The fallback list kept the build independent
          from a running service.
        </p>
      ) : null}

      <h2>Demo API</h2>
      <p>
        The lab reads and mutates its own data through{" "}
        <code>demo-api/server.mjs</code>: <code>GET /api/tips</code>,{" "}
        <code>POST /api/tips</code> and <code>DELETE /api/tips/:id</code>. It is
        independent from the SkillCheck backend and exists only to make the
        rendering differences observable.
      </p>
      <p>
        <span className="badge">Implemented</span> SK-102 adds{" "}
        <code>/ssr/headers</code> and <code>/ssg/[slug]</code>; SK-103 adds{" "}
        <code>/isr/[id]</code> and <code>/csr</code>; SK-104 adds{" "}
        <code>/jamstack</code>, the Pages Router route{" "}
        <code>/legacy/gssp</code> and the Nginx static site on port{" "}
        <code>3101</code>.
      </p>
    </>
  );
}
