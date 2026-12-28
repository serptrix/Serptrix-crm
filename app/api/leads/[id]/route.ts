import { prisma } from "@/lib/prisma";
import { body, forbidden, route } from "@/lib/api";
import { leadSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";
import { findLeadForUser } from "@/lib/leads-server";

export const GET = route({ module: "leads" }, async ({ user, params }) => findLeadForUser(user, params.id));

export const PATCH = route({ module: "leads", write: true }, async ({ user, req, params }) => {
  const before = await findLeadForUser(user, params.id);
  const data = await body(req, leadSchema);
  if (data.ownerId !== before.ownerId && !canDo(user.role, "assign")) data.ownerId = before.ownerId;
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.isLost && !data.lostReason) throw forbidden("A lost reason is required.");
  const stageChanged = data.stageId !== before.stageId;
  const lead = await prisma.lead.update({
    where: { id: before.id },
    data: {
      ...data,
      notes: data.notes || null,
      lostReason: stage.isLost ? data.lostReason : null,
      lostNote: stage.isLost ? data.lostNote : null,
      ...(stageChanged ? { stageChangedAt: new Date() } : {}),
    },
  });
  if (stageChanged) {
    await prisma.activity.create({ data: { type: "STAGE_CHANGE", subject: `Stage changed from ${before.stage.name} to ${stage.name}`, body: stage.isLost ? `Reason: ${data.lostReason}` : null, userId: user.id, leadId: lead.id } });
  }
  const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
  await audit(user.id, "UPDATE", "Lead", lead.id, `Updated lead ${lead.name}`, changes as never);
  if (lead.ownerId && lead.ownerId !== before.ownerId) {
    await notify([lead.ownerId], "LEAD_ASSIGNED", `Lead assigned to you: ${lead.name}`, { link: `/leads/${lead.id}`, actorId: user.id });
  }
  return { id: lead.id };
});

export const DELETE = route({ module: "leads", action: "delete" }, async ({ user, params }) => {
  const lead = await findLeadForUser(user, params.id);
  await prisma.lead.update({ where: { id: lead.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Lead", lead.id, `Moved lead ${lead.name} to trash`);
  return { ok: true };
});
