import { prisma } from "./prisma";

type Kind = "LEAD_ASSIGNED" | "TASK_DUE" | "TASK_ASSIGNED" | "DEAL_WON" | "PROPOSAL" | "PAYMENT" | "PROJECT" | "SYSTEM";

type PrefKey = "notifyLeadAssigned" | "notifyTaskDue" | "notifyDealWon" | "notifyMentions";
const PREF: Record<Kind, PrefKey | null> = {
  LEAD_ASSIGNED: "notifyLeadAssigned",
  TASK_DUE: "notifyTaskDue",
  TASK_ASSIGNED: "notifyTaskDue",
  DEAL_WON: "notifyDealWon",
  PROPOSAL: "notifyDealWon",
  PAYMENT: "notifyDealWon",
  PROJECT: "notifyMentions",
  SYSTEM: null, // always delivered
};

/** Creates in-app notifications, respecting each user's notification settings. Skips the actor. */
export async function notify(
  userIds: (string | null | undefined)[],
  kind: Kind,
  title: string,
  opts: { body?: string; link?: string; actorId?: string } = {},
) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x && x !== opts.actorId))];
  if (!ids.length) return;
  const pref = PREF[kind];
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, active: true, deletedAt: null },
    select: { id: true, notifyLeadAssigned: true, notifyTaskDue: true, notifyDealWon: true, notifyMentions: true },
  });
  const targets = users.filter((u) => (pref ? u[pref] : true));
  if (!targets.length) return;
  await prisma.notification.createMany({
    data: targets.map((u) => ({ userId: u.id, type: kind, title, body: opts.body, link: opts.link })),
  });
}

/** Managers and admins who should hear about team events (e.g. deal won). */
export async function managersOf(userId: string | null | undefined) {
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", active: true }, select: { id: true } });
  const ids = admins.map((a) => a.id);
  if (userId) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { managerId: true } });
    if (u?.managerId) ids.push(u.managerId);
  }
  return ids;
}
