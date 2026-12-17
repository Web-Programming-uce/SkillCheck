import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { chromium } from "@playwright/test";

const cdp = process.env.SKILLCHECK_WEBVIEW_CDP;
const mime = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm" };
const server = cdp ? undefined : await startServer(process.argv[2]);
const browser = cdp ? await chromium.connectOverCDP(cdp) : await chromium.launch();

try {
  const page = cdp ? browser.contexts()[0]?.pages()[0] : await browser.newPage();
  assert(page);
  const url = cdp ? "http://tauri.localhost/benchmark/index.html" : `http://127.0.0.1:${server.address().port}/`;
  await page.goto(url);
  const result = page.locator("#result[data-done]");
  await result.waitFor();
  assert.equal(await result.getAttribute("data-done"), "true", await result.textContent());
  const summary = JSON.parse(await result.textContent());
  assert.equal(summary.parity, true);
  if (!cdp) assert.equal(summary.mime, "application/wasm");
  const output = JSON.stringify({ runtime: browser.version(), ...summary }, null, 2);
  await new Promise((done) => process.stdout.write(output + "\n", done));
} finally {
  await browser.close();
  server?.close();
}

async function startServer(directory) {
  const root = resolve(directory);
  const instance = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root + sep) || !mime[extname(file)]) {
        response.writeHead(404).end();
        return;
      }
      const contents = await readFile(file);
      response.writeHead(200, {
        "Content-Type": mime[extname(file)],
        "Content-Security-Policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; base-uri 'none'",
      }).end(contents);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => instance.listen(0, "127.0.0.1", done));
  return instance;
}
