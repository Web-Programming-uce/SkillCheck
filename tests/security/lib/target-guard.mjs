// Security tests may only reach environments the team owns. Loopback is the default;
// a QA host is added by hand through ALLOWED_TARGETS for one authorized run.
const LOOPBACK = "127.0.0.1,localhost";

export function assertAllowedTarget(input, allowed = process.env.ALLOWED_TARGETS || LOOPBACK) {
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
