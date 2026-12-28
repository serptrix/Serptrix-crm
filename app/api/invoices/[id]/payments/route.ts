import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { paymentSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify, managersOf } from "@/lib/notify";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { findInvoiceForUser, recalcInvoice } from "@/lib/invoices-server";

export const POST = route({ module: "invoices", write: true }, async ({ user, req, params }) => {
  const inv = await findInvoiceForUser(user, params.id);
  if (inv.status === "CANCELLED") throw badRequest("This invoice is cancelled.");
  if (inv.status === "DRAFT") throw badRequest("Mark the invoice as sent before recording payments.");
  const data = await body(req, paymentSchema);
  const balance = Math.round((inv.total.toNumber() - inv.amountPaid.toNumber()) * 100) / 100;
  if (data.amount > balance + 0.001) throw badRequest(`That's more than the balance due (${balance.toFixed(2)} ${inv.currency}).`);
  const payment = await prisma.payment.create({ data: { ...data, paidAt: data.paidAt ?? new Date(), invoiceId: inv.id, recordedById: user.id } });
  const after = await recalcInvoice(inv.id);
  const amount = `${data.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${inv.currency}`;
  await prisma.activity.create({
    data: { type: "SYSTEM", subject: `Payment of ${amount} received on ${inv.number} (${PAYMENT_METHOD_LABELS[data.method]})`, userId: user.id, companyId: inv.companyId, dealId: inv.dealId, projectId: inv.projectId },
  });
  await notify([inv.createdById, ...(await managersOf(inv.createdById))], "PAYMENT", `Payment received: ${inv.number}`, { body: `${amount}${after.status === "PAID" ? " · invoice fully paid" : ""}`, link: `/invoices/${inv.id}`, actorId: user.id });
  await audit(user.id, "CREATE", "Payment", payment.id, `Recorded payment of ${amount} on ${inv.number}`);
  return { id: payment.id, status: after.status };
});
