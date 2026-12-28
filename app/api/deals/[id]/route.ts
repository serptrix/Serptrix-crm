import { prisma } from "@/lib/prisma";
import { body, badRequest, route } from "@/lib/api";
import { dealSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { assertLinksVisible } from "@/lib/related";
import { findDealForUser, onDealWon } from "@/lib/deals-server";

export const PATCH = route({ module: "deals", write: true }, async ({ user, req, params }) => {
  const before = await findDealForUser(user, params.id);
  const data = await body(req, dealSchema);
  await assertLinksVisible(user, { companyId: data.companyId, contactId: data.contactId });
  if (!canDo(user.role, "assign")) data.ownerId = before.ownerId;
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.isLost && !data.lostReason) throw badRequest("A lost reason is required.");
  const stageChanged = stage.id !== before.stageId;
  const deal = await prisma.deal.update({
    where: { id: before.id },
    data: {
      ...data,
      notes: data.notes || null,
      lostReason: stage.isLost ? data.lostReason : null,
      lostNote: stage.isLost ? data.lostNote : null,
      ...(stageChanged ? { wonAt: stage.isWon ? new Date() : null, closedAt: stage.isWon || stage.isLost ? new Date() : null } : {}),
    },
  });
  if (stageChanged) {
    await prisma.activity.create({ data: { type: "STAGE_CHANGE", subject: `Deal moved from ${before.stage.name} to ${stage.name}`, body: stage.isLost ? `Reason: ${data.lostReason}` : null, userId: user.id, dealId: deal.id, companyId: deal.companyId } });
    if (stage.isWon) await onDealWon(deal.id, user.id);
  }
  await audit(user.id, "UPDATE", "Deal", deal.id, `Updated deal ${deal.title}`, diff(before as never, data as never) as never);
  return { id: deal.id };
});

export const DELETE = route({ module: "deals", action: "delete" }, async ({ user, params }) => {
  const deal = await findDealForUser(user, params.id);
  await prisma.deal.update({ where: { id: deal.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Deal", deal.id, `Moved deal ${deal.title} to trash`);
  return { ok: true };
});
