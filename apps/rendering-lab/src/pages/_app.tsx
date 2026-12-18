import type { AppProps } from "next/app";

// The Pages Router does not inherit `app/layout.tsx`, so the shared stylesheet is
// imported again here. Both routers are compiled in the same build.
import "@/app/globals.css";

/**
 * Pages Router entry point. It exists so `/legacy/gssp` gets the lab stylesheet;
 * the App Router keeps its own `layout.tsx`.
 */
export default function LabPagesApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
