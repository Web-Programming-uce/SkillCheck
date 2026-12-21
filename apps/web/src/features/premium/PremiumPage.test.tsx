import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureSession, setTokenGetter } from "../../shared/api/http";
import { mockBilling, testCheckoutUrl } from "../../test/mocks/billing";
import { server } from "../../test/mocks/server";
import { useAuthStore } from "../auth/authStore";
import { rememberCheckout, restoreCheckout } from "./checkoutStorage";
import { externalBrowser } from "./externalBrowser";
import { PremiumPage } from "./PremiumPage";

vi.mock("./externalBrowser", async (importOriginal) => ({
  ...await importOriginal<typeof import("./externalBrowser")>(),
  externalBrowser: { openCheckout: vi.fn() },
}));

const ownerId = "premium-learner";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function renderPremium(path = "/premium") {
  const queries = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  return render(<QueryClientProvider client={queries}><MemoryRouter initialEntries={[path]}>
    <PremiumPage />
  </MemoryRouter></QueryClientProvider>);
}

async function startButton() {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name: "Abrir Checkout de prueba" });
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
}

describe("Premium page", () => {
  beforeEach(() => {
    sessionStorage.clear();
    configureSession(undefined);
    setTokenGetter(() => "synthetic-learner-token");
    useAuthStore.setState({ user: { id: ownerId, roles: ["USER"] }, status: "authenticated" });
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.mocked(externalBrowser.openCheckout).mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    configureSession(undefined);
    setTokenGetter(() => null);
    useAuthStore.setState({ user: null, status: "initializing" });
    sessionStorage.clear();
  });

  it("shows the inactive test plan and start action after authenticated profile loading", async () => {
    server.use(...mockBilling());
    renderPremium();
    expect(screen.getByRole("heading", { name: "Premium de prueba" })).toBeDefined();
    await startButton();
    expect(screen.getByText("Tu plan actual es Gratis.")).toBeDefined();
  });

  it("traverses creating, redirecting and pending with one checkout request", async () => {
    const response = deferred<Response>();
    const opened = deferred<void>();
    const create = vi.fn(() => response.promise);
    vi.mocked(externalBrowser.openCheckout).mockReturnValueOnce(opened.promise);
    server.use(...mockBilling({ checkout: create }));
    renderPremium();
    const button = await startButton();
    act(() => { fireEvent.click(button); fireEvent.click(button); });
    expect(screen.getByText("Creando sesión de prueba…")).toBeDefined();
    response.resolve(HttpResponse.json({ checkoutUrl: testCheckoutUrl, sessionId: "cs_test_fixture" }));
    expect(await screen.findByText("Abriendo Stripe Checkout…")).toBeDefined();
    expect(externalBrowser.openCheckout).toHaveBeenCalledExactlyOnceWith(testCheckoutUrl, "cs_test_fixture");
    expect(create).toHaveBeenCalledTimes(1);
    opened.resolve();
    expect(await screen.findByText("Esperando confirmación del plan.")).toBeDefined();
    expect(restoreCheckout(ownerId)).toEqual({ ownerId, deadline: expect.any(Number) });
    expect(JSON.stringify(sessionStorage)).not.toContain("cs_test_fixture");
  });

  it("keeps a restored attempt pending for a forged success return and confirms only after a plan response", async () => {
    let entitlement = "FREE";
    const profile = vi.fn(() => HttpResponse.json({ entitlement }));
    server.use(...mockBilling({ profile }));
    rememberCheckout({ ownerId, deadline: Date.now() + 90_000 });
    renderPremium("/premium?checkout=success&sessionId=cs_test_forged");
    expect(screen.getByText("Esperando confirmación del plan.")).toBeDefined();
    expect(screen.queryByText("Premium de prueba activo.")).toBeNull();
    entitlement = "DEMO_PREMIUM";
    fireEvent.focus(window);
    expect(await screen.findByText("Premium de prueba activo.")).toBeDefined();
    expect(profile).toHaveBeenCalledTimes(1);
    expect(externalBrowser.openCheckout).not.toHaveBeenCalled();
    expect(restoreCheckout(ownerId)).toBeNull();
  });

  it("shows an already active plan from the authenticated profile without opening checkout", async () => {
    server.use(...mockBilling({ profile: () => HttpResponse.json({ entitlement: "DEMO_PREMIUM" }) }));
    renderPremium();
    expect(await screen.findByText("Premium de prueba activo.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Abrir Checkout de prueba" })).toBeNull();
  });

  it("cancels pending verification and removes the deadline", async () => {
    rememberCheckout({ ownerId, deadline: Date.now() + 90_000 });
    renderPremium();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar verificación" }));
    expect(await screen.findByText("Verificación cancelada.")).toBeDefined();
    expect(restoreCheckout(ownerId)).toBeNull();
  });

  it("treats a web cancellation return as a UI hint only for an active checkout", async () => {
    rememberCheckout({ ownerId, deadline: Date.now() + 90_000 });
    const profile = vi.fn(() => HttpResponse.json({ entitlement: "FREE" }));
    server.use(...mockBilling({ profile }));
    renderPremium("/premium?checkout=cancelled");
    expect(screen.getByText("Verificación cancelada.")).toBeDefined();
    expect(restoreCheckout(ownerId)).toBeNull();
    expect(profile).not.toHaveBeenCalled();
  });

  it("ignores another learner's pending marker", async () => {
    rememberCheckout({ ownerId: "another-learner", deadline: Date.now() + 90_000 });
    server.use(...mockBilling());
    renderPremium();
    await startButton();
    expect(screen.queryByText("Esperando confirmación del plan.")).toBeNull();
  });

  it("shows CTA recovery when the checkout endpoint is unavailable", async () => {
    server.use(...mockBilling({ checkout: () => new HttpResponse(null, { status: 404 }) }));
    renderPremium();
    fireEvent.click(await startButton());
    expect((await screen.findByRole("alert")).textContent).toContain("Checkout de prueba no está disponible");
    expect(externalBrowser.openCheckout).not.toHaveBeenCalled();
  });

  it("does not retain a pending checkout when the browser fails", async () => {
    server.use(...mockBilling());
    vi.mocked(externalBrowser.openCheckout).mockRejectedValueOnce(new Error("Unavailable"));
    renderPremium();
    fireEvent.click(await startButton());
    expect((await screen.findByRole("alert")).textContent).toContain("No pudimos abrir Stripe Checkout");
    expect(restoreCheckout(ownerId)).toBeNull();
  });

  it("does not resume or report success when a reloaded checkout has expired", () => {
    rememberCheckout({ ownerId, deadline: Date.now() - 1 });
    renderPremium("/premium?checkout=success");
    expect(screen.getByRole("alert").textContent).toContain("después de dos minutos");
    expect(screen.queryByText("Premium de prueba activo.")).toBeNull();
  });
});
