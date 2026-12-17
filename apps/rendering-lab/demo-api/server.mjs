import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

/**
 * Demo API for the rendering lab.
 *
 * It is deliberately dependency-free (node:http only) and keeps its data in
 * memory so that every rendering strategy can be observed against the same
 * mutable source: POST a tip and watch SSR, ISR and CSR react differently.
 *
 * Endpoints:
 *   GET    /health
 *   GET    /api/tips
 *   POST   /api/tips        { "title": "..." }
 *   DELETE /api/tips/:id
 */

const PORT = Number.parseInt(process.env.PORT ?? "4010", 10);
const HOST = process.env.HOST ?? "0.0.0.0";
const MAX_TITLE_LENGTH = 120;

const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ??
    [
      "http://localhost:3100",
      "http://127.0.0.1:3100",
      "http://localhost:3101",
      "http://127.0.0.1:3101",
    ].join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

/** @type {Array<{ id: string, title: string, createdAt: string }>} */
const tips = [
  {
    id: randomUUID(),
    title: "Server rendering happens on every request",
    createdAt: new Date().toISOString(),
  },
  {
    id: randomUUID(),
    title: "Static generation happens once, at build time",
    createdAt: new Date().toISOString(),
  },
  {
    id: randomUUID(),
    title: "Incremental regeneration happens in the background",
    createdAt: new Date().toISOString(),
  },
];

function applyCors(request, response) {
  const origin = request.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
    response.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16 * 1024) {
      throw Object.assign(new Error("Payload too large"), { status: 413 });
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  }
}

function listTips() {
  return [...tips].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const server = createServer(async (request, response) => {
  applyCors(request, response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const { pathname } = url;

  try {
    if (request.method === "GET" && pathname === "/health") {
      sendJson(response, 200, { status: "ok", tips: tips.length });
      return;
    }

    if (request.method === "GET" && pathname === "/api/tips") {
      sendJson(response, 200, { tips: listTips() });
      return;
    }

    if (request.method === "POST" && pathname === "/api/tips") {
      const body = await readJsonBody(request);
      const title = typeof body.title === "string" ? body.title.trim() : "";

      if (!title) {
        sendJson(response, 400, { error: "title is required" });
        return;
      }
      if (title.length > MAX_TITLE_LENGTH) {
        sendJson(response, 400, {
          error: `title must be at most ${MAX_TITLE_LENGTH} characters`,
        });
        return;
      }

      const tip = { id: randomUUID(), title, createdAt: new Date().toISOString() };
      tips.push(tip);
      sendJson(response, 201, { tip });
      return;
    }

    if (request.method === "DELETE" && pathname.startsWith("/api/tips/")) {
      const id = decodeURIComponent(pathname.slice("/api/tips/".length));
      const index = tips.findIndex((tip) => tip.id === id);

      if (index === -1) {
        sendJson(response, 404, { error: "tip not found" });
        return;
      }

      const [removed] = tips.splice(index, 1);
      sendJson(response, 200, { tip: removed });
      return;
    }

    sendJson(response, 404, { error: "not found" });
  } catch (error) {
    const status = typeof error?.status === "number" ? error.status : 500;
    sendJson(response, status, {
      error: status === 500 ? "internal error" : error.message,
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`demo-api listening on http://${HOST}:${PORT}`);
});
