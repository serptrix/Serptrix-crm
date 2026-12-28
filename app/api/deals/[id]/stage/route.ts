import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { stageMoveSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { findDealForUser, onDealWon } from "@/lib/deals-server";

export const POST = route({ module: "deals", write: true }, async ({ user, req, params }) => {
  const deal = await findDealForUser(user, params.id);
  const data = await body(req, stageMoveSchema);
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.id === deal.stageId) return { ok: true };
  if (stage.isLost && !data.lostReason) throw badRequest("A lost reason is required to mark a deal as Lost.");
  await prisma.deal.update({
    where: { id: deal.id },
    data: {
      stageId: stage.id,
      probability: stage.probability,
      lostReason: stage.isLost ? data.lostReason : null,
      lostNote: stage.isLost ? data.lostNote : null,
      wonAt: stage.isWon ? new Date() : null,
      closedAt: stage.isWon || stage.isLost ? new Date() : null,
    },
  });
  await prisma.activity.create({
    data: { type: "STAGE_CHANGE", subject: `Deal moved from ${deal.stage.name} to ${stage.name}`, body: stage.isLost ? `Reason: ${data.lostReason}` : null, userId: user.id, dealId: deal.id, companyId: deal.companyId },
  });
  await audit(user.id, "UPDATE", "Deal", deal.id, `Moved deal ${deal.title} to ${stage.name}`);
  if (stage.isWon) await onDealWon(deal.id, user.id);
  return { ok: true };
});
