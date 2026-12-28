import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { findInvoiceForUser, recalcInvoice } from "@/lib/invoices-server";

const schema = z.object({ status: z.enum(["DRAFT", "SENT", "CANCELLED"]) });

export const POST = route({ module: "invoices", write: true }, async ({ user, req, params }) => {
  const inv = await findInvoiceForUser(user, params.id);
  const { status } = await body(req, schema);
  if (status === "DRAFT" && inv.amountPaid.toNumber() > 0) throw badRequest("An invoice with payments can't go back to draft.");
  if (status === "CANCELLED" && inv.amountPaid.toNumber() > 0) throw badRequest("Remove the recorded payments before cancelling this invoice.");
  await prisma.invoice.update({ where: { id: inv.id }, data: { status, sentAt: status === "SENT" ? inv.sentAt ?? new Date() : status === "DRAFT" ? null : inv.sentAt } });
  if (status === "SENT") await recalcInvoice(inv.id);
  const label = status === "SENT" ? (inv.status === "CANCELLED" ? "reopened" : "sent") : status.toLowerCase();
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Invoice ${inv.number} ${label}`, userId: user.id, companyId: inv.companyId, dealId: inv.dealId, projectId: inv.projectId } });
  await audit(user.id, "UPDATE", "Invoice", inv.id, `Invoice ${inv.number} ${label}`, { status: { from: inv.status, to: status } });
  return { ok: true };
});
