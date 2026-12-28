import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { proposalSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { assertLinksVisible } from "@/lib/related";
import { nextNumber } from "@/lib/doc-numbers";
import { buildDoc, syncDealOnSent } from "@/lib/proposals-server";

export const POST = route({ module: "proposals", write: true }, async ({ user, req }) => {
  const { items, ...data } = await body(req, proposalSchema);
  await assertLinksVisible(user, { companyId: data.companyId, contactId: data.contactId, dealId: data.dealId, leadId: data.leadId });
  const doc = buildDoc(items, data.discountType, data.discountValue, data.taxRate);
  const number = await nextNumber("proposal");
  const p = await prisma.proposal.create({
    data: {
      ...data,
      ...doc.totals,
      number,
      issueDate: data.issueDate ?? new Date(),
      notes: data.notes || null,
      terms: data.terms || null,
      sentAt: data.status === "SENT" ? new Date() : null,
      createdById: user.id,
      items: { create: doc.items },
    },
  });
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Proposal ${number} created`, userId: user.id, dealId: p.dealId, companyId: p.companyId, leadId: p.leadId } });
  if (p.status === "SENT") await syncDealOnSent(p.dealId, user.id);
  await audit(user.id, "CREATE", "Proposal", p.id, `Created proposal ${number}`);
  return { id: p.id, number };
});
