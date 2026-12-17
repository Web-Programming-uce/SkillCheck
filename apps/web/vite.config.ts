import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { validateBuildEnvironment } from "./build-environment";
import { audioWasmAssets } from "./audio-wasm-assets";
import { androidContentPolicy } from "./android-content-policy";
import { sentryBuildConfig } from "./sentry-config";
import { themeStartup } from "./theme-startup";
import { mockProfilePlugin } from "./src/features/auth/mockProfilePlugin";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  validateBuildEnvironment(env, command);
  const monitoring = sentryBuildConfig(env.VITE_SENTRY_DSN, env.VITE_BUILD_SHA);
  return {
    base: "./",
    define: {
      "import.meta.env.VITE_SENTRY_DSN": JSON.stringify(monitoring?.dsn ?? ""),
      "import.meta.env.VITE_BUILD_SHA": JSON.stringify(monitoring?.release ?? ""),
    },
    build: { assetsInlineLimit: (path) => path.endsWith(".wasm") ? false : undefined },
    plugins: [
      audioWasmAssets(),
      themeStartup(),
      ...(env.VITE_CLIENT_PLATFORM === "android" ? [androidContentPolicy(env)] : []),
      react(),
      tailwindcss(),
      ...(env.VITE_AUTH_MODE === "mock" ? [mockProfilePlugin()] : []),
    ],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/ws/attempts": { target: "ws://127.0.0.1:8081", ws: true },
        "/api/v1": { target: "http://127.0.0.1:8081", changeOrigin: true },
      },
    },
    test: {
      environment: "jsdom",
      environmentOptions: { jsdom: { url: "http://localhost:5173/" } },
      setupFiles: ["./src/test/setup.ts"],
    },
  };
});
