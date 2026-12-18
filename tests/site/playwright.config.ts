import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const baseURL = "http://127.0.0.1:4321";
const app = fileURLToPath(new URL("../../apps/site/", import.meta.url));

export default defineConfig({
  testDir: ".",
  outputDir: "../../docs/sprint-4/evidence/SK-303-artifacts.tmp/browser",
  use: { baseURL },
  webServer: process.env.SITE_PREVIEW_EXTERNAL === "1" ? undefined : {
    command: "pnpm run preview --host 127.0.0.1 --port 4321",
    cwd: app,
    url: baseURL,
    reuseExistingServer: false,
  },
});
