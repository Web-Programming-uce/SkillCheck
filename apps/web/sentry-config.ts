const dsnFormat = /^https:\/\/[a-f0-9]{32}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::[1-9][0-9]{0,4})?\/[1-9][0-9]*$/;
const shaFormat = /^[a-f0-9]{40}$/;

export function sentryBuildConfig(dsn?: string, release?: string) {
  if (!dsn || dsn !== dsn.trim() || !release || release.length !== 40 ||
      !dsnFormat.test(dsn) || !shaFormat.test(release)) return null;
  try {
    return { dsn, release, origin: new URL(dsn).origin };
  } catch {
    return null;
  }
}
