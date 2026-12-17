import { createHmac } from "node:crypto";
import { api } from "./api.mjs";

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Synthetic test-mode event. The default type is ignored by the API and changes no plan. */
export const billingEvent = ({ id, userId, type = "security.suite.ping" }) =>
  JSON.stringify({ id, type, livemode: false, data: { userId } });

export function sign(body, { timestamp = nowSeconds(), secret = process.env.BILLING_WEBHOOK_SECRET } = {}) {
  if (!secret) throw new Error("Set BILLING_WEBHOOK_SECRET to the DEV value of the stack.");
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export const deliver = (body, signature, options) => api("POST", "/webhooks/billing", {
  body,
  headers: { "Content-Type": "application/json", ...(signature && { "X-SkillCheck-Signature": signature }) },
  ...options,
});

export const CHECKOUT = "checkout.session.completed";
