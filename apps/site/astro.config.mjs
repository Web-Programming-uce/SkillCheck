import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "static",
  build: { inlineStylesheets: "never" },
  trailingSlash: "always",
  vite: { plugins: [tailwindcss()] },
});
