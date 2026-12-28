import "server-only";
import { prisma } from "./prisma";
import { dealScope } from "./scope";
import type { CurrentUser } from "./session";
import { notFound } from "./api";
import { managersOf, notify } from "./notify";

export async function findDealForUser(user: CurrentUser, id: string) {
  const deal = await prisma.deal.findFirst({ where: { AND: [dealScope(user), { id }] }, include: { stage: true } });
  if (!deal) throw notFound("Deal");
  return deal;
}

/** Side effects when a deal reaches Won: timestamps, linked lead stage, notifications. */
export async function onDealWon(dealId: string, actorId: string) {
  const deal = await prisma.deal.findUniqueOrThrow({ where: { id: dealId }, include: { company: { select: { name: true } } } });
  const won = await prisma.pipelineStage.findFirst({ where: { isWon: true } });
  if (deal.leadId && won) {
    await prisma.lead.update({ where: { id: deal.leadId }, data: { stageId: won.id, stageChangedAt: new Date(), lostReason: null } });
  }
  const pms = await prisma.user.findMany({ where: { role: "PROJECT_MANAGER", active: true, deletedAt: null }, select: { id: true } });
  await notify([...(await managersOf(deal.ownerId)), ...pms.map((p) => p.id), deal.ownerId], "DEAL_WON", `Deal won: ${deal.title}`, {
    body: `${deal.company?.name ?? ""} · ready to set up as a project`.replace(/^ · /, ""),
    link: `/deals/${deal.id}`,
    actorId,
  });
}
