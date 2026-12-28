import { addHours } from "date-fns";
import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { activitySchema } from "@/lib/validators";
import { assertLinksVisible, inheritLinks } from "@/lib/related";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";

export const POST = route({ module: "activities" }, async ({ user, req }) => {
  const data = await body(req, activitySchema);
  const { followUpAt, ...rest } = data;
  await assertLinksVisible(user, rest);
  const links = await inheritLinks({ leadId: rest.leadId, dealId: rest.dealId, companyId: rest.companyId, contactId: rest.contactId, projectId: rest.projectId });
  const activity = await prisma.activity.create({
    data: { ...rest, ...links, occurredAt: rest.occurredAt ?? new Date(), userId: user.id },
  });
  // Logging a contact attempt on a "New" lead moves it to "Contacted"
  if (rest.leadId && rest.type !== "NOTE") {
    const lead = await prisma.lead.findUnique({ where: { id: rest.leadId }, include: { stage: true } });
    if (lead && lead.stage.tone === "NEW") {
      const contacted = await prisma.pipelineStage.findFirst({ where: { tone: "CONTACTED" }, orderBy: { order: "asc" } });
      if (contacted) {
        await prisma.lead.update({ where: { id: lead.id }, data: { stageId: contacted.id, stageChangedAt: new Date() } });
        await prisma.activity.create({ data: { type: "STAGE_CHANGE", subject: `Stage changed from ${lead.stage.name} to ${contacted.name}`, userId: user.id, leadId: lead.id } });
      }
    }
  }
  let taskId: string | undefined;
  if (followUpAt) {
    const task = await prisma.task.create({
      data: {
        title: rest.nextStep ? rest.nextStep : `Follow up: ${rest.subject}`,
        type: "FOLLOW_UP",
        dueAt: followUpAt,
        reminderAt: addHours(followUpAt, -1),
        assigneeId: user.id,
        createdById: user.id,
        leadId: links.leadId,
        dealId: links.dealId,
        companyId: links.companyId,
        contactId: links.contactId,
      },
    });
    taskId = task.id;
  }
  return { id: activity.id, taskId, message: `${ACTIVITY_TYPE_LABELS[rest.type]} logged${taskId ? " and follow-up scheduled" : ""}` };
});
