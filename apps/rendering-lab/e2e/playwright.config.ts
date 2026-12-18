import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";

/**
 * End-to-end suite for the rendering lab (SK-506 / WP-136).
 *
 * It starts the lab and, unless `E2E_DEMO_API=off`, its demo API, then runs the
 * five specs in `./specs`. The suite is split in two runs on purpose:
 *
 * - the live run (`pnpm run e2e`) starts the demo API and covers SSR, ISR and
 *   CSR;
 * - the outage run (`E2E_DEMO_API=off pnpm run e2e:api-off`) does not start the
 *   demo API, so SSG and Jamstack are exercised with the API really stopped.
 *
 * The server build has to exist before either run: `next start` serves the
 * output of `pnpm run build`. The CI job builds first; locally the same command
 * is in the README.
 */

const labRoot = fileURLToPath(new URL("..", import.meta.url));
const chromiumPath = process.env.E2E_CHROMIUM_PATH;
const apiOff = process.env.E2E_DEMO_API === "off";
const labPort = Number(process.env.E2E_LAB_PORT ?? 3100);
const apiPort = Number(process.env.E2E_DEMO_API_PORT ?? 4010);

if (!Number.isInteger(labPort) || labPort < 1024 || labPort > 65535) {
  throw new Error("Invalid E2E_LAB_PORT.");
}
if (!Number.isInteger(apiPort) || apiPort < 1024 || apiPort > 65535) {
  throw new Error("Invalid E2E_DEMO_API_PORT.");
}

const labUrl = `http://127.0.0.1:${labPort}`;
const apiUrl = `http://127.0.0.1:${apiPort}`;

const appServer = {
  command: `node node_modules/next/dist/bin/next start --port ${labPort}`,
  cwd: labRoot,
  url: `${labUrl}/`,
  env: { RENDERING_MODE: "server" },
  reuseExistingServer: false,
  timeout: 120_000,
};

const apiServer = {
  command: "node demo-api/server.mjs",
  cwd: labRoot,
  url: `${apiUrl}/health`,
  env: { PORT: String(apiPort) },
  reuseExistingServer: false,
  timeout: 30_000,
};

export default defineConfig({
  testDir: "./specs",
  outputDir: process.env.E2E_OUTPUT_DIR ?? "../test-results",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // The ISR spec mutates the shared demo API and measures a 10-second window,
  // so the specs run one at a time in a fixed order.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [
    ["list"],
    ["html", { outputFolder: process.env.E2E_REPORT_DIR ?? "../playwright-report", open: "never" }],
  ],
  webServer: apiOff ? [appServer] : [apiServer, appServer],
  use: {
    baseURL: labUrl,
    channel: chromiumPath ? undefined : "chromium",
    trace: "retain-on-failure",
    launchOptions: { executablePath: chromiumPath },
  },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
});
