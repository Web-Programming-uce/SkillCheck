import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "SkillCheck · rendering lab",
  description:
    "Teaching lab comparing SSR, SSG, ISR, CSR and Jamstack with Next.js App and Pages routers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>SkillCheck · rendering lab</strong>
          <nav>
            <Link href="/">Home</Link>
            <Link href="/ssr/headers">SSR</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
