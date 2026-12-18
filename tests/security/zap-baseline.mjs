// Passive OWASP ZAP baseline (spider and passive rules, no active scan).
//   node tests/security/zap-baseline.mjs <url> [report-name]
// Scan only environments the team owns. ALLOWED_TARGETS defaults to loopback;
// add the QA host by hand for a single authorized run.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const IMAGE = "ghcr.io/zaproxy/zaproxy:2.17.1";
const LOOPBACK = ["127.0.0.1", "localhost"];
const outputDir = fileURLToPath(new URL("../../security-results/zap/", import.meta.url));

export function resolveTarget(input, allowed = process.env.ALLOWED_TARGETS || LOOPBACK.join(",")) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error("Target must be an absolute http(s) URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Target must use http or https.");
  if (url.username || url.password) throw new Error("Target must not contain credentials.");
  const hosts = allowed.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (!hosts.includes(url.hostname)) {
    throw new Error(`Target host "${url.hostname}" is not in ALLOWED_TARGETS (${hosts.join(", ")}).`);
  }
  return url;
}

function docker(args, options = {}) {
  const result = spawnSync("docker", args, { encoding: "utf8", windowsHide: true, ...options });
  if (result.error) throw new Error(`Docker could not run: ${result.error.message}`);
  return result;
}

function main([input, name = "zap-report"]) {
  if (!input) throw new Error("Usage: node tests/security/zap-baseline.mjs <url> [report-name]");
  const url = resolveTarget(input);
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Report name accepts lowercase letters, digits and hyphens.");

  // The guard above runs before any Docker command.
  const engine = docker(["info", "--format", "{{.OperatingSystem}}"]);
  if (engine.status !== 0) throw new Error("Docker daemon unavailable.");
  const network = [];
  if (LOOPBACK.includes(url.hostname)) {
    // Loopback inside the container is not the host: Docker Desktop needs its alias, Linux the host network.
    if (engine.stdout.includes("Docker Desktop")) url.hostname = "host.docker.internal";
    else network.push("--network", "host");
  }

  mkdirSync(outputDir, { recursive: true });
  if (process.platform !== "win32") chmodSync(outputDir, 0o777); // The container writes as its own user.
  const report = join(outputDir, `${name}.json`);
  rmSync(report, { force: true });
  const scan = docker([
    "run", "--rm", ...network, "-v", `${outputDir}:/zap/wrk:rw`, IMAGE,
    "zap-baseline.py", "-t", url.href, "-r", `${name}.html`, "-J", `${name}.json`,
  ], { stdio: "inherit" });
  // 0 = clean, 1 = FAIL rules, 2 = WARN rules; anything else means the scan did not complete.
  if (![0, 1, 2].includes(scan.status)) throw new Error(`ZAP did not complete (exit ${scan.status}).`);

  const alerts = JSON.parse(readFileSync(report, "utf8")).site.flatMap((site) => site.alerts);
  const count = (risk) => alerts.filter((alert) => Number(alert.riskcode) === risk).length;
  console.log(`Alert types: high ${count(3)}, medium ${count(2)}, low ${count(1)}, informational ${count(0)}`);
  if (count(3) > 0) throw new Error("High findings need a fix or a classification.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`ZAP baseline: ${error.message}`);
    process.exitCode = 1;
  }
}
