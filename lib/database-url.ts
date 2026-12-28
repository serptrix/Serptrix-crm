/**
 * Cleans up the connection string and adapts it for Neon. The Neon dashboard offers the string on its own
 * or as a `psql '…'` command, so either can be pasted into DATABASE_URL.
 */
function parse(raw: string | undefined): URL | null {
  const match = raw?.match(/postgres(?:ql)?:\/\/[^\s'"]+/);
  if (!match) return null;
  try {
    return new URL(match[0]);
  } catch {
    return null;
  }
}

const isNeon = (url: URL) => url.hostname.endsWith(".neon.tech");

/** For the running app: Neon's connection pooler, with time for a sleeping database to wake up. */
export function appDatabaseUrl(raw = process.env.DATABASE_URL): string | undefined {
  const url = parse(raw);
  if (!url) return raw;
  if (isNeon(url)) {
    const [endpoint, ...rest] = url.hostname.split(".");
    if (!endpoint.endsWith("-pooler")) url.hostname = [`${endpoint}-pooler`, ...rest].join(".");
    if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "15");
    if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "15");
  }
  return url.toString();
}

/** For migrations, which need a direct connection rather than the pooler. */
export function directDatabaseUrl(raw = process.env.DATABASE_URL): string | undefined {
  const url = parse(raw);
  if (!url) return undefined;
  if (isNeon(url)) {
    url.hostname = url.hostname.replace("-pooler.", ".");
    if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "15");
  }
  return url.toString();
}
