import { prisma } from "@/lib/prisma";
import { notFound, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { invoiceScope } from "@/lib/scope";
import { recalcInvoice } from "@/lib/invoices-server";

export const DELETE = route({ module: "invoices", write: true }, async ({ user, params }) => {
  const p = await prisma.payment.findFirst({ where: { id: params.id, invoice: invoiceScope(user) }, include: { invoice: { select: { id: true, number: true, currency: true } } } });
  if (!p) throw notFound("Payment");
  await prisma.payment.delete({ where: { id: p.id } });
  await recalcInvoice(p.invoice.id);
  await audit(user.id, "DELETE", "Payment", p.id, `Removed payment of ${p.amount.toNumber()} ${p.invoice.currency} from ${p.invoice.number}`);
  return { ok: true };
});
