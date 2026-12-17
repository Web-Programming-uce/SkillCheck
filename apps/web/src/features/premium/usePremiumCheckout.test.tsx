import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, configureSession } from "../../shared/api/http";
import { useAuthStore } from "../auth/authStore";
import { readPlan } from "./api";
import { rememberCheckout, restoreCheckout, verificationTimeMs } from "./checkoutStorage";
import { usePremiumCheckout } from "./usePremiumCheckout";

vi.mock("./api", () => ({ createCheckoutSession: vi.fn(), readPlan: vi.fn() }));

const ownerId = "timer-learner";
const profile = vi.mocked(readPlan);

function renderCheckout() {
  const client = new QueryClient();
  function wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return renderHook(() => usePremiumCheckout(ownerId, false), { wrapper });
}

async function advance(milliseconds: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(milliseconds); });
}

function holdPlan() {
  let complete!: (plan: Awaited<ReturnType<typeof readPlan>>) => void;
  profile.mockImplementationOnce(() => new Promise((resolve) => { complete = resolve; }));
  return async () => {
    await act(async () => { complete("DEMO_PREMIUM"); });
  };
}

describe("Premium polling lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    sessionStorage.clear();
    rememberCheckout({ ownerId, deadline: Date.now() + verificationTimeMs });
    useAuthStore.setState({ user: { id: ownerId, roles: ["USER"] }, status: "authenticated" });
    profile.mockReset().mockResolvedValue("FREE");
  });

  afterEach(() => {
    vi.useRealTimers();
    configureSession(undefined);
    useAuthStore.setState({ user: null, status: "initializing" });
    sessionStorage.clear();
  });

  it("reads /me every three seconds and stops on authenticated Premium", async () => {
    profile.mockResolvedValueOnce("FREE").mockResolvedValueOnce("DEMO_PREMIUM");
    const { result } = renderCheckout();
    await advance(2_999);
    expect(profile).not.toHaveBeenCalled();
    await advance(1);
    expect(profile).toHaveBeenCalledTimes(1);
    expect(result.current.state.kind).toBe("pending");
    await advance(2_999);
    expect(profile).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(profile).toHaveBeenCalledTimes(2);
    expect(result.current.state.kind).toBe("success");
    await advance(verificationTimeMs);
    expect(profile).toHaveBeenCalledTimes(2);
  });

  it("rejects a late Premium response and schedules nothing past the deadline", async () => {
    const complete = holdPlan();
    const { result } = renderCheckout();
    await advance(verificationTimeMs - 1);
    expect(result.current.state.kind).toBe("pending");
    expect(profile).toHaveBeenCalledTimes(1);
    expect(profile.mock.calls[0]?.[0]?.aborted).toBe(false);
    await advance(1);
    expect(profile.mock.calls[0]?.[0]?.aborted).toBe(true);
    expect(result.current.state).toEqual({ kind: "error", reason: "expired" });
    await complete();
    await advance(10_000);
    expect(profile).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({ kind: "error", reason: "expired" });
  });

  it("resumes on focus and reconnect without exceeding the polling rate", async () => {
    vi.mocked(document.hasFocus).mockReturnValue(false);
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { result } = renderCheckout();
    await advance(6_000);
    expect(result.current.online).toBe(false);
    expect(profile).not.toHaveBeenCalled();
    vi.mocked(document.hasFocus).mockReturnValue(true);
    act(() => window.dispatchEvent(new Event("focus")));
    expect(profile).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    act(() => window.dispatchEvent(new Event("online")));
    await advance(0);
    expect(profile).toHaveBeenCalledTimes(1);
    act(() => window.dispatchEvent(new Event("focus")));
    await advance(2_999);
    expect(profile).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(profile).toHaveBeenCalledTimes(2);
  });

  it("aborts an in-flight read on cancellation and ignores its response", async () => {
    const complete = holdPlan();
    const { result } = renderCheckout();
    await advance(3_000);
    act(() => result.current.cancelVerification());
    expect(profile.mock.calls[0]?.[0]?.aborted).toBe(true);
    expect(restoreCheckout(ownerId)).toBeNull();
    await complete();
    await advance(verificationTimeMs);
    expect(result.current.state.kind).toBe("cancelled");
    expect(profile).toHaveBeenCalledTimes(1);
  });

  it("cleans up an in-flight read and timers on unmount and preserves the return marker", async () => {
    const complete = holdPlan();
    const { unmount } = renderCheckout();
    await advance(3_000);
    unmount();
    expect(profile.mock.calls[0]?.[0]?.aborted).toBe(true);
    expect(restoreCheckout(ownerId)).not.toBeNull();
    await complete();
    await advance(verificationTimeMs);
    expect(profile).toHaveBeenCalledTimes(1);
  });

  it.each(["switch account", "sign out"])("ends verification on %s", async (event) => {
    const session = new AbortController();
    configureSession({ token: () => "synthetic", renew: () => null, signal: () => session.signal, mock: false });
    const complete = holdPlan();
    const { result } = renderCheckout();
    await advance(3_000);
    act(() => {
      session.abort();
      useAuthStore.setState(event === "sign out" ? { user: null, status: "anonymous" } : {
        user: { id: "different-learner", roles: ["USER"] },
      });
    });
    expect(profile.mock.calls[0]?.[0]?.aborted).toBe(true);
    expect(restoreCheckout(ownerId)).toBeNull();
    await complete();
    await advance(verificationTimeMs);
    expect(result.current.state.kind).toBe("pending");
    expect(profile).toHaveBeenCalledTimes(1);
  });

  it("retries transient verification errors and stops on an unauthorized response", async () => {
    profile.mockRejectedValueOnce(new Error("unreachable"))
      .mockRejectedValueOnce(new ApiClientError(401, "invalid session"));
    const { result } = renderCheckout();
    await advance(3_000);
    expect(result.current.verificationUnavailable).toBe(true);
    expect(result.current.state.kind).toBe("pending");
    await advance(3_000);
    expect(result.current.state).toEqual({ kind: "error", reason: "session" });
    await advance(verificationTimeMs);
    expect(profile).toHaveBeenCalledTimes(2);
  });
});
