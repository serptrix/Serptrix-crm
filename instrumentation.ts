/** Hosted servers run in UTC. "Today", due times and reports should follow the team's own clock. */
export function register() {
  const zone = process.env.APP_TIMEZONE || (process.env.VERCEL ? "Asia/Karachi" : undefined);
  if (zone) process.env.TZ = zone;
}
