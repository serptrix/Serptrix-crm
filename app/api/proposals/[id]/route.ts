import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { proposalSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { assertLinksVisible } from "@/lib/related";
import { buildDoc, findProposalForUser } from "@/lib/proposals-server";

export const PATCH = route({ module: "proposals", write: true }, async ({ user, req, params }) => {
  const before = await findProposalForUser(user, params.id);
  const { items, status: _status, ...data } = await body(req, proposalSchema);
  await assertLinksVisible(user, { companyId: data.companyId, contactId: data.contactId, dealId: data.dealId, leadId: data.leadId });
  const doc = buildDoc(items, data.discountType, data.discountValue, data.taxRate);
  await prisma.$transaction([
    prisma.proposalItem.deleteMany({ where: { proposalId: before.id } }),
    prisma.proposal.update({
      where: { id: before.id },
      data: { ...data, ...doc.totals, issueDate: data.issueDate ?? before.issueDate, notes: data.notes || null, terms: data.terms || null, items: { create: doc.items } },
    }),
  ]);
  await audit(user.id, "UPDATE", "Proposal", before.id, `Updated proposal ${before.number}`, { total: { from: before.total.toNumber(), to: doc.totals.total } });
  return { id: before.id };
});

export const DELETE = route({ module: "proposals", action: "delete" }, async ({ user, params }) => {
  const p = await findProposalForUser(user, params.id);
  await prisma.proposal.update({ where: { id: p.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Proposal", p.id, `Moved proposal ${p.number} to trash`);
  return { ok: true };
});
