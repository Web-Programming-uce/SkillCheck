// Disposable stack for the security suite: node tests/security/stack.mjs <up|logs|down>
// Own Compose project, images and volumes. "up" writes random DEV values to
// tests/security/.env (ignored by Git) and never reads infra/.env.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const envFile = fileURLToPath(new URL(".env", import.meta.url));
const realmFile = fileURLToPath(new URL("../../infra/keycloak/realm-skillcheck.json", import.meta.url));

// Fixed ports: the realm redirects and the token issuer depend on them.
const fixed = {
  DEV_BIND_ADDRESS: "127.0.0.1",
  WEB_PORT: "8080",
  GATEWAY_PORT: "8081",
  KEYCLOAK_PORT: "8180",
  CORE_IMAGE: "skillcheck-core:security",
  GATEWAY_IMAGE: "skillcheck-gateway:security",
  WEB_IMAGE: "skillcheck-web:security",
  KEYCLOAK_DB_NAME: "keycloak",
  KEYCLOAK_DB_USER: "keycloak",
  KC_BOOTSTRAP_ADMIN_USERNAME: "admin",
  MONGO_ROOT_USERNAME: "root",
  MONGO_APP_USERNAME: "app",
};
const random = [
  "POSTGRES_PASSWORD", "KEYCLOAK_DB_PASSWORD", "KC_BOOTSTRAP_ADMIN_PASSWORD", "REDIS_PASSWORD",
  "MONGO_ROOT_PASSWORD", "MONGO_APP_PASSWORD", "QDRANT_API_KEY", "BILLING_WEBHOOK_SECRET",
];

function syntheticUser(role, username) {
  const user = JSON.parse(readFileSync(realmFile, "utf8")).users.find((entry) => entry.username === username);
  const password = user?.credentials.find((entry) => entry.type === "password")?.value;
  if (!password) throw new Error(`Synthetic user ${username} is missing from the DEV realm.`);
  return { [`SECURITY_${role}_USER`]: username, [`SECURITY_${role}_PASSWORD`]: password };
}

function writeEnv() {
  const values = {
    ...fixed,
    ...Object.fromEntries(random.map((name) => [name, randomBytes(24).toString("hex")])),
    ...syntheticUser("LEARNER", "learner@skillcheck.test"),
    ...syntheticUser("ADMIN", "admin@skillcheck.test"),
  };
  writeFileSync(envFile, Object.entries(values).map(([name, value]) => `${name}=${value}\n`).join(""), { mode: 0o600 });
}

function compose(...args) {
  // Shell variables win over --env-file in Compose, so apply the generated values on top.
  const env = { ...process.env, ...Object.fromEntries(
    readFileSync(envFile, "utf8").trim().split("\n").map((line) => line.split(/=(.*)/s).slice(0, 2))) };
  const result = spawnSync("docker", [
    "compose", "-p", "skillcheck-security", "--env-file", envFile,
    "-f", "infra/compose.yaml", "-f", "infra/compose.identity.yaml",
    "-f", "infra/compose.datastores.yaml", "-f", "tests/security/compose.security.yaml", ...args,
  ], { cwd: root, env, stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`docker compose ${args[0]} failed (exit ${result.status}).`);
}

try {
  switch (process.argv[2]) {
    case "up":
      // Existing volumes keep the passwords of the run that created them.
      if (!existsSync(envFile)) writeEnv();
      compose("build", "core-a", "gateway", "web");
      // Redis is the only store of the datastores overlay that the cases need.
      compose("up", "-d", "--no-build", "--wait", "--wait-timeout", "300", "keycloak", "redis", "web");
      break;
    case "logs":
      compose("logs", "--no-color", "--tail", "200", "core-a", "core-b", "gateway", "web", "keycloak");
      break;
    case "down":
      if (!existsSync(envFile)) writeEnv();
      compose("down", "-v", "--remove-orphans");
      rmSync(envFile);
      break;
    default:
      console.error("Usage: node tests/security/stack.mjs <up|logs|down>");
      process.exitCode = 1;
  }
} catch (error) {
  console.error(`Security stack: ${error.message}`);
  process.exitCode = 1;
}
