import { z } from "zod";
import { apiFetch } from "../../shared/api/http";

const checkoutSession = z.object({
  checkoutUrl: z.string().min(1),
  sessionId: z.string().regex(/^cs_test_[A-Za-z0-9_]+$/),
});
const profilePlan = z.object({ entitlement: z.enum(["FREE", "DEMO_PREMIUM"]) });

export async function createCheckoutSession() {
  return checkoutSession.parse(await apiFetch<unknown>("/billing/checkout-session", { method: "POST", auth: true }));
}

export async function readPlan(signal: AbortSignal) {
  return profilePlan.parse(await apiFetch<unknown>("/me", { auth: true, signal })).entitlement;
}
