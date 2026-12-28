/**
 * NEXTAUTH_SECRET when it is set. On Vercel it can be left out: DATABASE_URL already holds a strong random
 * password, and NextAuth hashes whatever it is given into the actual session key. Changing either signs
 * everyone out. Elsewhere there is no fallback, because a local database password is usually a known default.
 */
export function authSecret(): string | undefined {
  if (process.env.NEXTAUTH_SECRET) return process.env.NEXTAUTH_SECRET;
  if (process.env.VERCEL && process.env.DATABASE_URL) return `serptrix-crm/session:${process.env.DATABASE_URL}`;
  return undefined;
}
