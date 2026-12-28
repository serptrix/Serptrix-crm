import { prisma } from "@/lib/prisma";
import { badRequest, body, forbidden, route } from "@/lib/api";
import { bulkLeadSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";
import { leadScope } from "@/lib/scope";

export const POST = route({ module: "leads", action: "bulk" }, async ({ user, req }) => {
  const data = await body(req, bulkLeadSchema);
  const leads = await prisma.lead.findMany({ where: { AND: [leadScope(user), { id: { in: data.ids } }] }, select: { id: true, name: true, stageId: true } });
  const ids = leads.map((l) => l.id);
  if (!ids.length) throw badRequest("None of the selected leads are available to you.");
  const now = new Date();
  let summary = "";

  switch (data.action) {
    case "assign": {
      if (!canDo(user.role, "assign")) throw forbidden();
      await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { ownerId: data.ownerId } });
      const owner = data.ownerId ? await prisma.user.findUnique({ where: { id: data.ownerId }, select: { name: true } }) : null;
      summary = `Assigned ${ids.length} leads to ${owner?.name ?? "nobody"}`;
      if (data.ownerId) await notify([data.ownerId], "LEAD_ASSIGNED", `${ids.length} leads assigned to you`, { link: "/leads?owner=me", actorId: user.id });
      break;
    }
    case "stage": {
      if (!data.stageId) throw badRequest("Pick a stage.");
      const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
      if (stage.isLost && !data.lostReason) throw badRequest("A lost reason is required to mark leads as Lost.");
      await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { stageId: stage.id, stageChangedAt: now, lostReason: stage.isLost ? data.lostReason : null } });
      await prisma.activity.createMany({
        data: leads.filter((l) => l.stageId !== stage.id).map((l) => ({ type: "STAGE_CHANGE" as const, subject: `Stage changed to ${stage.name} (bulk update)`, body: stage.isLost ? `Reason: ${data.lostReason}` : null, userId: user.id, leadId: l.id })),
      });
      summary = `Moved ${ids.length} leads to ${stage.name}`;
      break;
    }
    case "priority": {
      if (!data.priority) throw badRequest("Pick a priority.");
      await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { priority: data.priority } });
      summary = `Set priority ${data.priority.toLowerCase()} on ${ids.length} leads`;
      break;
    }
    case "tag": {
      if (!data.tag) throw badRequest("Enter a tag.");
      const tag = data.tag.toLowerCase();
      await prisma.$executeRaw`UPDATE "Lead" SET tags = array_append(tags, ${tag}) WHERE id = ANY(${ids}) AND NOT (${tag} = ANY(tags))`;
      summary = `Tagged ${ids.length} leads with "${tag}"`;
      break;
    }
    case "delete": {
      if (!canDo(user.role, "delete")) throw forbidden();
      await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { deletedAt: now } });
      summary = `Moved ${ids.length} leads to trash`;
      break;
    }
  }
  await audit(user.id, data.action === "delete" ? "DELETE" : "UPDATE", "Lead", null, summary, { ids });
  return { ok: true, count: ids.length, summary };
});
