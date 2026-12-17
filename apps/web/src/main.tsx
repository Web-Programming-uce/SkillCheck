
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";

import { router } from "./app/router";
import { AppProviders } from "./app/providers";

import { startMonitoring } from "./shared/monitoring/sentry";
import "./styles/theme.css";

startMonitoring(import.meta.env.VITE_SENTRY_DSN, import.meta.env.VITE_BUILD_SHA, import.meta.env.VITE_DEPLOYMENT_ENV);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
