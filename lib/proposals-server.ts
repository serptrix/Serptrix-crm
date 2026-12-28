import "server-only";
import { prisma } from "./prisma";
import { proposalScope } from "./scope";
import { notFound } from "./api";
import { computeTotals } from "./totals";
import type { CurrentUser } from "./session";

export async function findProposalForUser(user: CurrentUser, id: string) {
  const p = await prisma.proposal.findFirst({ where: { AND: [proposalScope(user), { id }] } });
  if (!p) throw notFound("Proposal");
  return p;
}

type Item = { serviceId?: string | null; description: string; quantity: number; unitPrice: number };

/** Totals + item rows ready for Prisma. */
export function buildDoc(items: Item[], discountType: "PERCENT" | "FIXED", discountValue: number, taxRate: number) {
  const t = computeTotals(items, discountType, discountValue, taxRate);
  return {
    totals: { subtotal: t.subtotal, discountAmount: t.discountAmount, taxAmount: t.taxAmount, total: t.total },
    items: items.map((i, idx) => ({ serviceId: i.serviceId ?? null, description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, amount: t.lines[idx], order: idx })),
  };
}

/** Moving a proposal to Sent nudges its deal to "Proposal Sent" if it was earlier in the pipeline. */
export async function syncDealOnSent(dealId: string | null, actorId: string) {
  if (!dealId) return;
  const deal = await prisma.deal.findUnique({ where: { id: dealId }, include: { stage: true } });
  const target = await prisma.pipelineStage.findFirst({ where: { tone: "PROPOSAL" } });
  if (!deal || !target || deal.stage.isWon || deal.stage.isLost || deal.stage.order >= target.order) return;
  await prisma.deal.update({ where: { id: dealId }, data: { stageId: target.id, probability: target.probability } });
  await prisma.activity.create({ data: { type: "STAGE_CHANGE", subject: `Stage changed from ${deal.stage.name} to ${target.name}`, userId: actorId, dealId, companyId: deal.companyId } });
}
