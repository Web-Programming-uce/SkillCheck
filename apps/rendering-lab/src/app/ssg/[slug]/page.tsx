import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getArticlesAtBuildTime } from "@/lib/articles";

/**
 * SSG routes. `generateStaticParams` lists the slugs while `next build` runs,
 * so each page is rendered once and then served as static HTML. `revalidate =
 * false` and `dynamicParams = false` mean nothing is regenerated at runtime and
 * unknown slugs are a 404 instead of an on-demand render.
 */
export const dynamicParams = false;
export const revalidate = false;

/** Evaluated while `next build` renders the pages. */
const BUILD_TIME = new Date().toISOString();

export const metadata: Metadata = {
  title: "SSG · article",
  description:
    "Page generated once at build time from data read from the demo API.",
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const { articles } = await getArticlesAtBuildTime();
  return articles.map(({ slug }) => ({ slug }));
}

export default async function SsgArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const { articles, error, fetchedAt } = await getArticlesAtBuildTime();
  const article = articles.find((candidate) => candidate.slug === slug);

  if (!article) {
    notFound();
  }

  const others = articles.filter((candidate) => candidate.slug !== article.slug);

  return (
    <>
      <p className="meta">
        <Link href="/">Home</Link> / <code>/ssg/[slug]</code>
      </p>

      <h1>{article.title}</h1>
      <p>
        <span className="badge">SSG</span>{" "}
        <span className="badge">source: {article.source}</span>
      </p>

      <p className="lead">{article.summary}</p>

      <table>
        <tbody>
          <tr>
            <th scope="row">Slug</th>
            <td>
              <code>{article.slug}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">Generated at</th>
            <td>
              <code>{BUILD_TIME}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">Data read at</th>
            <td>
              <code>{fetchedAt}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">Rendered on</th>
            <td>Build time, then served as a file</td>
          </tr>
        </tbody>
      </table>

      {error ? (
        <p className="notice">
          The demo API was not reachable while the build ran, so the slug list
          came from the fallback content: {error}
        </p>
      ) : null}

      <h2>Why this page does not change</h2>
      <p>
        The HTML above was written by <code>next build</code>. Adding a tip to
        the demo API afterwards does not modify it: there is no server render and
        no revalidation window on this route.
      </p>
      <pre>
        <code>{`curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3100/ssg/${article.slug}`}</code>
      </pre>

      <h2>Other static pages</h2>
      <ul>
        {others.map((other) => (
          <li key={other.slug}>
            <Link href={`/ssg/${other.slug}`}>{other.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
