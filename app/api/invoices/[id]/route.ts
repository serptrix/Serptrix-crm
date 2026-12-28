import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { invoiceSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { assertLinksVisible } from "@/lib/related";
import { buildDoc } from "@/lib/proposals-server";
import { findInvoiceForUser, recalcInvoice } from "@/lib/invoices-server";

export const PATCH = route({ module: "invoices", write: true }, async ({ user, req, params }) => {
  const before = await findInvoiceForUser(user, params.id);
  const { items, status: _s, ...data } = await body(req, invoiceSchema);
  await assertLinksVisible(user, { companyId: data.companyId, projectId: data.projectId, dealId: data.dealId });
  const doc = buildDoc(items, data.discountType, data.discountValue, data.taxRate);
  if (doc.totals.total < before.amountPaid.toNumber()) throw badRequest("The new total is less than what has already been paid. Remove a payment first.");
  await prisma.$transaction([
    prisma.invoiceItem.deleteMany({ where: { invoiceId: before.id } }),
    prisma.invoice.update({
      where: { id: before.id },
      data: { ...data, ...doc.totals, issueDate: data.issueDate ?? before.issueDate, notes: data.notes || null, items: { create: doc.items.map(({ serviceId: _x, ...i }) => i) } },
    }),
  ]);
  await recalcInvoice(before.id);
  await audit(user.id, "UPDATE", "Invoice", before.id, `Updated invoice ${before.number}`, { total: { from: before.total.toNumber(), to: doc.totals.total } });
  return { id: before.id };
});

export const DELETE = route({ module: "invoices", action: "delete" }, async ({ user, params }) => {
  const inv = await findInvoiceForUser(user, params.id);
  await prisma.invoice.update({ where: { id: inv.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Invoice", inv.id, `Moved invoice ${inv.number} to trash`);
  return { ok: true };
});
