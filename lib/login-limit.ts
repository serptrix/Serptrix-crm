import { prisma } from "./prisma";

const WINDOW_MS = 15 * 60_000;
const KEEP_MS = 24 * 60 * 60_000;
const MAX_PER_IP = 10;
/** Higher than the per-address limit, so one stranger can't easily lock a real user out. */
const MAX_PER_EMAIL = 50;

/**
 * Records a sign-in attempt before the password is checked, so parallel guesses are counted too.
 * Returns the attempt's id to clear on success, or null when there have been too many failures.
 */
export async function startLoginAttempt(email: string, ip: string): Promise<string | null> {
  const now = Date.now();
  const since = new Date(now - WINDOW_MS);
  const attempt = await prisma.loginAttempt.create({ data: { email, ip }, select: { id: true } });
  const [byIp, byEmail] = await Promise.all([
    prisma.loginAttempt.count({ where: { ip, createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { email, createdAt: { gte: since } } }),
    prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now - KEEP_MS) } } }),
  ]);
  if (byIp <= MAX_PER_IP && byEmail <= MAX_PER_EMAIL) return attempt.id;
  // A refused try doesn't extend the wait
  await clearLoginAttempt(attempt.id);
  return null;
}

export async function clearLoginAttempt(id: string) {
  await prisma.loginAttempt.deleteMany({ where: { id } });
}
