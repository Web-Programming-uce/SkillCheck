import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError, getSessionSignal } from "../../shared/api/http";
import { useOnlineStatus } from "../../shared/errors/useOnlineStatus";
import { useAuthStore } from "../auth/authStore";
import { createCheckoutSession, readPlan } from "./api";
import { externalBrowser, InvalidCheckoutUrl } from "./externalBrowser";
import { forgetCheckout, rememberCheckout, restoreCheckout, verificationTimeMs, type PendingCheckout } from "./checkoutStorage";

const pollIntervalMs = 3_000;
type CheckoutError = "unavailable" | "creation" | "destination" | "browser" | "storage" | "expired" | "session";
type CheckoutState =
  | { kind: "inactive" | "creating" | "success" | "cancelled" }
  | { kind: "redirecting" | "pending"; checkout: PendingCheckout }
  | { kind: "error"; reason: CheckoutError };

function initialState(ownerId: string, cancelledReturn: boolean): CheckoutState {
  const checkout = restoreCheckout(ownerId);
  if (!checkout) return { kind: "inactive" };
  if (checkout.deadline <= Date.now()) return { kind: "error", reason: "expired" };
  if (cancelledReturn) return { kind: "cancelled" };
  return { kind: "pending", checkout };
}

function ownsSession(ownerId: string, signal?: AbortSignal) {
  const { user, status } = useAuthStore.getState();
  return !signal?.aborted && status === "authenticated" && user?.id === ownerId;
}

export function usePremiumCheckout(ownerId: string, cancelledReturn: boolean) {
  const [state, setState] = useState(() => initialState(ownerId, cancelledReturn));
  const [verificationUnavailable, setVerificationUnavailable] = useState(false);
  const online = useOnlineStatus();
  const queries = useQueryClient();
  const mounted = useRef<AbortController | null>(null);
  const stopVerification = useRef<(() => void) | undefined>(undefined);
  const plan = useQuery({
    queryKey: ["premium", "plan", ownerId],
    queryFn: ({ signal }) => readPlan(signal),
    enabled: state.kind === "inactive",
    staleTime: 0,
    retry: false,
    meta: { inlineError: true },
  });
  const creationKey = ["premium", "checkout-session", ownerId];
  const create = useMutation({
    mutationKey: creationKey,
    mutationFn: createCheckoutSession,
    retry: false,
    networkMode: "always",
    meta: { inlineError: true },
  });
  const checkout = state.kind === "pending" || state.kind === "redirecting" ? state.checkout : null;

  useEffect(() => {
    const lifetime = new AbortController();
    mounted.current = lifetime;
    return () => lifetime.abort();
  }, []);

  useEffect(() => {
    if (state.kind !== "cancelled") return;
    const saved = restoreCheckout(ownerId);
    if (saved) forgetCheckout(saved);
  }, [ownerId, state.kind]);

  useEffect(() => {
    if (!checkout) return;
    const session = getSessionSignal();
    const queryKey = ["premium", "verification", ownerId, checkout.deadline];
    let nextPoll: number | undefined;
    let checking = false;
    let finished = false;
    let lastRequest = Number.NEGATIVE_INFINITY;

    function stop() {
      finished = true;
      window.clearTimeout(nextPoll);
      window.clearTimeout(expiry);
      void queries.cancelQueries({ queryKey, exact: true });
    }
    stopVerification.current = stop;

    function expire() {
      stop();
      if (ownsSession(ownerId, session)) setState({ kind: "error", reason: "expired" });
    }

    const expiry = window.setTimeout(expire, Math.max(0, checkout.deadline - Date.now()));

    function schedule(delay: number) {
      window.clearTimeout(nextPoll);
      if (!finished) nextPoll = window.setTimeout(() => void verify(), delay);
    }

    async function verify() {
      if (finished || !checkout || !ownsSession(ownerId, session)) return;
      if (Date.now() >= checkout.deadline) { expire(); return; }
      if (checking || document.hidden || !document.hasFocus() || !navigator.onLine) return;
      const delay = lastRequest + pollIntervalMs - Date.now();
      if (delay > 0) { schedule(delay); return; }
      lastRequest = Date.now();
      checking = true;
      try {
        const result = await queries.fetchQuery({
          queryKey, queryFn: ({ signal }) => readPlan(signal), staleTime: 0, gcTime: 0,
          retry: false, networkMode: "always", meta: { inlineError: true },
        });
        if (finished || !ownsSession(ownerId, session)) return;
        if (Date.now() >= checkout.deadline) { expire(); return; }
        if (result === "DEMO_PREMIUM") {
          stop();
          forgetCheckout(checkout);
          setState({ kind: "success" });
          void queries.invalidateQueries({ queryKey: ["me"] });
        } else {
          setVerificationUnavailable(false);
        }
      } catch (error) {
        if (finished || !ownsSession(ownerId, session)) return;
        if (Date.now() >= checkout.deadline) { expire(); return; }
        if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
          stop();
          setState({ kind: "error", reason: "session" });
        } else {
          setVerificationUnavailable(true);
        }
      } finally {
        checking = false;
        schedule(Math.max(0, lastRequest + pollIntervalMs - Date.now()));
      }
    }

    const resume = () => void verify();
    const suspend = () => window.clearTimeout(nextPoll);
    const onVisibilityChange = () => document.hidden ? suspend() : resume();
    const onSessionEnd = () => { forgetCheckout(checkout); stop(); };
    session?.addEventListener("abort", onSessionEnd, { once: true });
    if (state.kind === "pending") {
      window.addEventListener("focus", resume);
      window.addEventListener("blur", suspend);
      window.addEventListener("online", resume);
      window.addEventListener("offline", suspend);
      document.addEventListener("visibilitychange", onVisibilityChange);
      schedule(pollIntervalMs);
    }
    return () => {
      stop();
      stopVerification.current = undefined;
      session?.removeEventListener("abort", onSessionEnd);
      window.removeEventListener("focus", resume);
      window.removeEventListener("blur", suspend);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", suspend);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [checkout, ownerId, queries, state.kind]);

  const canStart = state.kind === "inactive" && plan.isSuccess && !plan.isFetching && plan.data === "FREE" && online;

  async function startCheckout() {
    const lifetime = mounted.current?.signal;
    const session = getSessionSignal();
    const current = () => !lifetime?.aborted && ownsSession(ownerId, session);
    if (!canStart || !current() || !navigator.onLine || queries.isMutating({ mutationKey: creationKey, exact: true })) return;
    setVerificationUnavailable(false);
    setState({ kind: "creating" });
    let createdSession: Awaited<ReturnType<typeof createCheckoutSession>>;
    try {
      createdSession = await create.mutateAsync();
    } catch (error) {
      if (current()) {
        const unavailable = error instanceof ApiClientError && [404, 405, 501, 503].includes(error.status);
        setState({ kind: "error", reason: unavailable ? "unavailable" : "creation" });
      }
      return;
    }
    if (!current()) return;

    const nextCheckout = { ownerId, deadline: Date.now() + verificationTimeMs };
    try {
      rememberCheckout(nextCheckout);
    } catch {
      setState({ kind: "error", reason: "storage" });
      return;
    }
    setState({ kind: "redirecting", checkout: nextCheckout });
    try {
      await externalBrowser.openCheckout(createdSession.checkoutUrl, createdSession.sessionId);
      if (current() && Date.now() < nextCheckout.deadline) setState({ kind: "pending", checkout: nextCheckout });
    } catch (error) {
      forgetCheckout(nextCheckout);
      if (current() && Date.now() < nextCheckout.deadline) {
        setState({ kind: "error", reason: error instanceof InvalidCheckoutUrl ? "destination" : "browser" });
      }
    }
  }

  function cancelVerification() {
    if (state.kind !== "pending") return;
    stopVerification.current?.();
    forgetCheckout(state.checkout);
    setState({ kind: "cancelled" });
  }

  function reviewPlan() {
    const saved = restoreCheckout(ownerId);
    if (saved) forgetCheckout(saved);
    setState({ kind: "inactive" });
    void queries.invalidateQueries({ queryKey: ["premium", "plan", ownerId], exact: true });
  }

  return {
    state: state.kind === "inactive" && plan.isSuccess && !plan.isFetching && plan.data === "DEMO_PREMIUM" ? { kind: "success" } as const : state,
    canStart, online, plan, verificationUnavailable, startCheckout, cancelVerification, reviewPlan,
  };
}
