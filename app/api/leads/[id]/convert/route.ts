import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { convertLeadSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { findLeadForUser } from "@/lib/leads-server";

export const POST = route({ module: "deals", write: true }, async ({ user, req, params }) => {
  const lead = await findLeadForUser(user, params.id);
  if (lead.convertedAt && lead.contactId) throw badRequest("This lead was already converted.");
  const data = await body(req, convertLeadSchema);
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  const ownerId = lead.ownerId ?? user.id;

  const result = await prisma.$transaction(async (tx) => {
    const company =
      (lead.companyId && (await tx.company.findUnique({ where: { id: lead.companyId } }))) ||
      (await tx.company.create({
        data: { name: data.companyName, email: lead.email, phone: lead.phone, country: lead.country, city: lead.city, ownerId },
      }));
    const contact = await tx.contact.create({
      data: {
        firstName: data.contactFirstName,
        lastName: data.contactLastName,
        email: lead.email,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        companyId: company.id,
        ownerId,
      },
    });
    const deal = await tx.deal.create({
      data: {
        title: data.dealTitle,
        value: data.dealValue,
        currency: data.currency,
        probability: stage.probability,
        expectedCloseDate: data.expectedCloseDate,
        stageId: stage.id,
        serviceId: lead.serviceId,
        companyId: company.id,
        contactId: contact.id,
        leadId: lead.id,
        ownerId,
        wonAt: stage.isWon ? new Date() : null,
        closedAt: stage.isWon || stage.isLost ? new Date() : null,
      },
    });
    const leadStage = await tx.pipelineStage.findUniqueOrThrow({ where: { id: lead.stageId } });
    await tx.lead.update({
      where: { id: lead.id },
      data: {
        convertedAt: new Date(),
        companyId: company.id,
        contactId: contact.id,
        ...(leadStage.order < stage.order ? { stageId: stage.id, stageChangedAt: new Date() } : {}),
      },
    });
    // move the lead's history onto the client record too
    await tx.activity.updateMany({ where: { leadId: lead.id, companyId: null }, data: { companyId: company.id, contactId: contact.id } });
    await tx.activity.create({
      data: { type: "SYSTEM", subject: `Converted to client ${company.name} and deal "${deal.title}"`, userId: user.id, leadId: lead.id, dealId: deal.id, companyId: company.id, contactId: contact.id },
    });
    return { companyId: company.id, contactId: contact.id, dealId: deal.id };
  });
  await audit(user.id, "CONVERT", "Lead", lead.id, `Converted ${lead.name} to client + deal`, result);
  return result;
});
