import { captureEvent, close, flush, getClient, withScope } from "@sentry/react";
import { afterEach, expect, it, vi } from "vitest";
import { sentryBuildConfig } from "../../../sentry-config";
import { startMonitoring } from "./sentry";

const sha = "a".repeat(40);
const syntheticDsn = "https://" + "b".repeat(32) + "@ingest.example.test/42";

afterEach(async () => { await close(); });

it.each([undefined, "", "https://example.test/42", syntheticDsn + "?bad",
  syntheticDsn.replace("https:", "http:"), syntheticDsn.replace("@", ":password@"),
  syntheticDsn.replace("ingest", "*")])("disables an unconfigured or invalid DSN %s", (dsn) => {
  const factory = vi.fn();
  expect(startMonitoring(dsn, sha, "test", factory)).toBeUndefined();
  expect(factory).not.toHaveBeenCalled();
});

it("derives one exact HTTPS CSP origin and requires a full release SHA", () => {
  expect(sentryBuildConfig(syntheticDsn, sha)?.origin).toBe("https://ingest.example.test");
  expect(sentryBuildConfig(syntheticDsn, "invalid")).toBeNull();
});

it("keeps initialization optional when the SDK transport cannot start", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(startMonitoring(syntheticDsn, sha, "test", () => { throw new Error("CANARY_INIT"); })).toBeUndefined();
  expect(warn).toHaveBeenCalledExactlyOnceWith("SkillCheck error monitoring could not start.");
});

it("reuses the client if monitoring is started twice", () => {
  const factory = vi.fn(() => ({ send: async () => ({}), flush: async () => true }));
  expect(startMonitoring(syntheticDsn, sha, "test", factory)).toBeDefined();
  expect(startMonitoring(syntheticDsn, sha, "test", factory)).toBe(getClient());
  expect(factory).toHaveBeenCalledTimes(1);
});

it("projects data before fetch serialization and sends the next event after a failed request", async () => {
  const send = vi.fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError("Synthetic network failure"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", send);
  expect(startMonitoring(syntheticDsn, sha, "qa")).toBeDefined();

  const event = {
    user: { email: "CANARY_EMAIL", ip_address: "CANARY_IP", username: "CANARY_NAME" },
    request: { url: "https://example.test/?code=CANARY_QUERY&access_token=CANARY_TOKEN#CANARY_FRAGMENT",
      cookies: { session: "CANARY_COOKIE" }, headers: { Authorization: "CANARY_BEARER", Cookie: "CANARY_HEADER" },
      data: { transcript: "CANARY_TRANSCRIPT" } },
    extra: { nested: [{ audio: new Blob(["CANARY_AUDIO"]), refresh_token: "CANARY_REFRESH", password: "CANARY_PASSWORD" }] },
    breadcrumbs: [{ message: "CANARY_BREADCRUMB" }],
    message: "CANARY_MESSAGE",
    exception: { values: [{ type: "TypeError", value: "CANARY_EXCEPTION", stacktrace: {
      frames: [{ filename: "CANARY_PATH", function: "CANARY_FUNCTION", lineno: 34, colno: 8 }],
    } }] },
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    const id = withScope((scope) => {
      scope.addAttachment({ filename: "CANARY_FILE", data: "CANARY_ATTACHMENT" });
      return captureEvent(event);
    });
    await flush(2000);
    expect(send).toHaveBeenCalledTimes(attempt);
    const [url, request] = send.mock.calls[attempt - 1];
    expect(new URL(String(url)).origin).toBe("https://ingest.example.test");
    expect(request).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
    const serialized = request?.body;
    expect(typeof serialized).toBe("string");
    expect(serialized).not.toContain("CANARY_");
    const [header, item, payload, ...rest] = String(serialized).split("\n").map((line) => JSON.parse(line));
    expect(header).toEqual({ event_id: id });
    expect(item.type).toBe("event");
    expect(rest).toEqual([]);
    expect(payload).toMatchObject({ event_id: id, release: sha, environment: "qa", platform: "javascript",
      exception: { values: [{ type: "TypeError", stacktrace: { frames: [{ filename: "skillcheck-client.js", lineno: 34, colno: 8 }] } }] },
    });
    expect(Object.keys(payload).sort()).toEqual(["environment", "event_id", "exception", "level", "platform", "release", "sdk", "timestamp"]);
  }
});
