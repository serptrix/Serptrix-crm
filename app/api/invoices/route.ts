import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { invoiceSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { assertLinksVisible } from "@/lib/related";
import { nextNumber } from "@/lib/doc-numbers";
import { buildDoc } from "@/lib/proposals-server";

export const POST = route({ module: "invoices", write: true }, async ({ user, req }) => {
  const { items, ...data } = await body(req, invoiceSchema);
  await assertLinksVisible(user, { companyId: data.companyId, projectId: data.projectId, dealId: data.dealId });
  // Inherit links from the source proposal / project so the invoice shows up everywhere.
  let { companyId, dealId, projectId } = data;
  if (data.proposalId) {
    const p = await prisma.proposal.findUnique({ where: { id: data.proposalId }, select: { companyId: true, dealId: true } });
    companyId ??= p?.companyId ?? null;
    dealId ??= p?.dealId ?? null;
    if (!projectId && dealId) projectId = (await prisma.project.findFirst({ where: { dealId, deletedAt: null }, select: { id: true } }))?.id ?? null;
  }
  if (projectId) {
    const pr = await prisma.project.findUnique({ where: { id: projectId }, select: { companyId: true, dealId: true } });
    companyId ??= pr?.companyId ?? null;
    dealId ??= pr?.dealId ?? null;
  }
  const doc = buildDoc(items, data.discountType, data.discountValue, data.taxRate);
  const number = await nextNumber("invoice");
  const status = data.status === "PAID" || data.status === "PARTIAL" ? "SENT" : data.status;
  const inv = await prisma.invoice.create({
    data: {
      ...data,
      ...doc.totals,
      companyId, dealId, projectId,
      status,
      number,
      issueDate: data.issueDate ?? new Date(),
      notes: data.notes || null,
      sentAt: status === "SENT" ? new Date() : null,
      createdById: user.id,
      items: { create: doc.items.map(({ serviceId: _s, ...i }) => i) },
    },
  });
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Invoice ${number} created`, userId: user.id, companyId, dealId, projectId } });
  await audit(user.id, "CREATE", "Invoice", inv.id, `Created invoice ${number}`);
  return { id: inv.id, number };
});
