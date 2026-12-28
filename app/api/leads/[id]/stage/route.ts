import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { stageMoveSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { managersOf, notify } from "@/lib/notify";
import { findLeadForUser } from "@/lib/leads-server";

export const POST = route({ module: "leads", write: true }, async ({ user, req, params }) => {
  const lead = await findLeadForUser(user, params.id);
  const data = await body(req, stageMoveSchema);
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.id === lead.stageId) return { ok: true };
  if (stage.isLost && !data.lostReason) throw badRequest("A lost reason is required to mark a lead as Lost.");
  await prisma.lead.update({
    where: { id: lead.id },
    data: {
      stageId: stage.id,
      stageChangedAt: new Date(),
      lostReason: stage.isLost ? data.lostReason : null,
      lostNote: stage.isLost ? data.lostNote : null,
    },
  });
  await prisma.activity.create({
    data: {
      type: "STAGE_CHANGE",
      subject: `Stage changed from ${lead.stage.name} to ${stage.name}`,
      body: stage.isLost ? `Reason: ${data.lostReason}${data.lostNote ? ` (${data.lostNote})` : ""}` : null,
      userId: user.id,
      leadId: lead.id,
    },
  });
  await audit(user.id, "UPDATE", "Lead", lead.id, `Moved ${lead.name} to ${stage.name}`, { stage: { from: lead.stage.name, to: stage.name } });
  if (stage.isWon) {
    await notify(await managersOf(lead.ownerId), "DEAL_WON", `Lead won: ${lead.name}`, { link: `/leads/${lead.id}`, actorId: user.id });
  }
  return { ok: true, stage: stage.name };
});
