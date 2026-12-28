import "server-only";
import type { Prisma } from "@prisma/client";
import { startOfDay } from "date-fns";
import { prisma } from "./prisma";
import { invoiceScope } from "./scope";
import { notFound } from "./api";
import type { CurrentUser } from "./session";

export async function findInvoiceForUser(user: CurrentUser, id: string) {
  const inv = await prisma.invoice.findFirst({ where: { AND: [invoiceScope(user), { id }] } });
  if (!inv) throw notFound("Invoice");
  return inv;
}

/** Recomputes amountPaid from payments and moves status between SENT / PARTIAL / PAID. */
export async function recalcInvoice(id: string) {
  const inv = await prisma.invoice.findUniqueOrThrow({ where: { id }, include: { payments: { select: { amount: true } } } });
  const paid = Math.round(inv.payments.reduce((a, p) => a + p.amount.toNumber(), 0) * 100) / 100;
  let status = inv.status;
  if (status !== "CANCELLED") {
    const total = inv.total.toNumber();
    if (paid >= total && total > 0) status = "PAID";
    else if (paid > 0) status = "PARTIAL";
    else if (status === "PAID" || status === "PARTIAL") status = "SENT";
  }
  return prisma.invoice.update({ where: { id }, data: { amountPaid: paid, status, sentAt: status !== "DRAFT" ? inv.sentAt ?? new Date() : inv.sentAt } });
}

/** Status filter that understands the computed "OVERDUE" state. */
export function invoiceStatusWhere(status: string | undefined): Prisma.InvoiceWhereInput {
  const today = startOfDay(new Date());
  switch (status) {
    case "OVERDUE": return { status: { in: ["SENT", "PARTIAL"] }, dueDate: { lt: today } };
    case "OUTSTANDING": return { status: { in: ["SENT", "PARTIAL"] } };
    case "SENT": return { status: "SENT", dueDate: { gte: today } };
    case "PARTIAL": return { status: "PARTIAL" };
    case "PAID": case "DRAFT": case "CANCELLED": return { status };
    default: return {};
  }
}
