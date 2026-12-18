import { getClient, globalHandlersIntegration, init, makeFetchTransport, type BrowserOptions, type ErrorEvent } from "@sentry/react";
import { sentryBuildConfig } from "../../../sentry-config";

const errorTypes = new Set(["Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "URIError"]);
const environments = new Set(["development", "test", "qa", "production"]);

export function sanitizeSentryError(event: ErrorEvent, release: string, environment: string): ErrorEvent {
  return {
    event_id: /^[a-f0-9]{32}$/.test(event.event_id ?? "") ? event.event_id : undefined,
    timestamp: Number.isFinite(event.timestamp) ? event.timestamp : undefined,
    type: undefined,
    platform: "javascript",
    level: "error",
    release,
    environment,
    exception: {
      values: event.exception?.values?.slice(-5).map((exception) => ({
        type: exception.type && errorTypes.has(exception.type) ? exception.type : "Error",
        stacktrace: {
          frames: exception.stacktrace?.frames?.slice(-16).map((frame) => ({
            filename: "skillcheck-client.js",
            lineno: Number.isSafeInteger(frame.lineno) ? frame.lineno : undefined,
            colno: Number.isSafeInteger(frame.colno) ? frame.colno : undefined,
          })),
        },
      })) ?? [{ type: "Error" }],
    },
  };
}

export function startMonitoring(
  dsn: string | undefined,
  release: string | undefined,
  target: string | undefined,
  transport: BrowserOptions["transport"] = (options) => makeFetchTransport({
    ...options,
    fetchOptions: { credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" },
  }),
) {
  const config = sentryBuildConfig(dsn, release);
  if (!config) return;
  const activeClient = getClient();
  if (activeClient?.getTransport() && activeClient.getOptions().enabled !== false) return activeClient;
  const environment = target && environments.has(target) ? target : "development";

  const options: BrowserOptions = {
    dsn: config.dsn,
    release: config.release,
    environment,
    defaultIntegrations: false,
    integrations: [globalHandlersIntegration()],
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    sendClientReports: false,
    tracePropagationTargets: [],
    transport: (options) => {
      const downstream = transport(options);
      return {
        flush: (timeout) => downstream.flush(timeout),
        send: ([header, items]) => {
          const errors = items.filter(([item]) => item.type === "event");
          if (!errors.length) return Promise.resolve({});
          // Sentry types model each envelope category separately. The item filter selects event items only.
          const envelope = [{ event_id: header.event_id }, errors] as Parameters<typeof downstream.send>[0];
          return downstream.send(envelope);
        },
      };
    },
    beforeSend: (event) => sanitizeSentryError(event, config.release, environment),
  };

  try {
    const client = init(options);
    if (client?.getTransport()) return client;
  } catch {
    // Monitoring must stay optional even if the SDK cannot initialize in this runtime.
  }
  console.warn("SkillCheck error monitoring could not start.");
}
