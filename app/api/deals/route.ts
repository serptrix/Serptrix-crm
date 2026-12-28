import { prisma } from "@/lib/prisma";
import { body, badRequest, route } from "@/lib/api";
import { dealSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { assertLinksVisible } from "@/lib/related";
import { onDealWon } from "@/lib/deals-server";
import { notify } from "@/lib/notify";

export const POST = route({ module: "deals", write: true }, async ({ user, req }) => {
  const data = await body(req, dealSchema);
  await assertLinksVisible(user, { companyId: data.companyId, contactId: data.contactId, leadId: data.leadId });
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.isLost && !data.lostReason) throw badRequest("A lost reason is required.");
  const ownerId = canDo(user.role, "assign") ? data.ownerId ?? user.id : user.id;
  const deal = await prisma.deal.create({
    data: {
      ...data,
      notes: data.notes || null,
      ownerId,
      wonAt: stage.isWon ? new Date() : null,
      closedAt: stage.isWon || stage.isLost ? new Date() : null,
    },
  });
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Deal created: ${deal.title}`, userId: user.id, dealId: deal.id, companyId: deal.companyId, contactId: deal.contactId, leadId: deal.leadId } });
  await audit(user.id, "CREATE", "Deal", deal.id, `Created deal ${deal.title}`);
  if (ownerId !== user.id) await notify([ownerId], "LEAD_ASSIGNED", `Deal assigned to you: ${deal.title}`, { link: `/deals/${deal.id}`, actorId: user.id });
  if (stage.isWon) await onDealWon(deal.id, user.id);
  return { id: deal.id };
});
