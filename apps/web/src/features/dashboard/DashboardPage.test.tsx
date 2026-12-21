import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, expect, it } from "vitest";
import { setTokenGetter } from "../../shared/api/http";
import { server } from "../../test/mocks/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import { useAuthStore } from "../auth/authStore";
import { DashboardPage } from "./DashboardPage";

afterEach(() => {
  setTokenGetter(() => null);
  useAuthStore.setState({ user: null, status: "initializing" });
});

it("formats aggregate scores for Spanish display and preserves missing values", async () => {
  setTokenGetter(() => "synthetic");
  useAuthStore.setState({ user: { id: "synthetic-admin", roles: ["ADMIN"] }, status: "authenticated" });
  server.use(http.get("*/api/v1/admin/dashboard/summary", () => HttpResponse.json({
    usersTotal: 5,
    attemptsTotal: 9,
    attemptsByStatus: { SCORED: 9 },
    avgScoreByLanguage: { ES: 55.333333333333336, EN: null },
  })));

  renderWithProviders(<DashboardPage />);

  expect(await screen.findByText("55,33")).toBeTruthy();
  expect(screen.getByText("No disponible")).toBeTruthy();
  expect(screen.queryByText("55.333333333333336")).toBeNull();
});
