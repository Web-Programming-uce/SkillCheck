import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Removes the Next.js cache before an E2E run.
 *
 * `/isr/[id]` keeps its page and fetch entries in `.next/cache`. A repeated local
 * run would otherwise start from the previous run's data and the ISR assertions
 * would describe the old snapshot instead of the current demo API. CI starts from
 * a fresh checkout, so this only makes local runs match CI.
 */

const cache = fileURLToPath(new URL("../.next/cache", import.meta.url));

rmSync(cache, { recursive: true, force: true });
console.log(`[e2e] cleared ${cache}`);
