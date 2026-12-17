import { randomUUID } from "node:crypto";
import { bearer, GATEWAY_URL, request } from "./http.mjs";

/** Calls the API through the gateway. A plain object body is sent as JSON. */
export function api(method, path, { token, json, headers = {}, ...options } = {}) {
  return request(`${GATEWAY_URL}/api/v1${path}`, {
    method,
    headers: {
      ...(token && bearer(token)),
      ...(json !== undefined && { "Content-Type": "application/json" }),
      ...headers,
    },
    ...(json !== undefined && { body: JSON.stringify(json) }),
    ...options,
  });
}

export const createAttempt = (token, json) =>
  api("POST", "/attempts", { token, json, headers: { "Idempotency-Key": randomUUID() } });
