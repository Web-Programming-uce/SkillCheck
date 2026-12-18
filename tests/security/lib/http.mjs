import { setTimeout as sleep } from "node:timers/promises";
import { assertAllowedTarget } from "./target-guard.mjs";

export const GATEWAY_URL = process.env.SECURITY_GATEWAY_URL || "http://127.0.0.1:8081";
export const WEB_URL = process.env.SECURITY_WEB_URL || "http://127.0.0.1:8080";
export const KEYCLOAK_URL = process.env.SECURITY_KEYCLOAK_URL || "http://127.0.0.1:8180";

// The gateway allows 10 requests per second per client. Spacing the requests keeps the
// limiter out of the other cases; only the rate-limit case turns pacing off.
const PACE_MS = 120;
let nextSlot = 0;

/** Every request of the suite goes through here: guard first, then the network. */
export async function request(url, { pace = true, ...options } = {}) {
  const target = assertAllowedTarget(url);
  if (pace) {
    const now = Date.now();
    const slot = Math.max(now, nextSlot);
    nextSlot = slot + PACE_MS;
    if (slot > now) await sleep(slot - now);
  }
  // Redirects are never followed, so a response cannot lead the suite to another host.
  return fetch(target, { redirect: "manual", signal: AbortSignal.timeout(15_000), ...options });
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });
