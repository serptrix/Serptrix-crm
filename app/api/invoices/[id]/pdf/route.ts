import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { findInvoiceForUser } from "@/lib/invoices-server";
import { pdfResponse, renderDocPdf } from "@/lib/pdf/document-pdf";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";

export const runtime = "nodejs";

export const GET = route({ module: "invoices" }, async ({ user, req, params }) => {
  await findInvoiceForUser(user, params.id);
  const [inv, profile] = await Promise.all([
    prisma.invoice.findUniqueOrThrow({
      where: { id: params.id },
      include: { items: { orderBy: { order: "asc" } }, company: { include: { contacts: { where: { deletedAt: null }, take: 1, orderBy: { createdAt: "asc" } } } }, payments: { orderBy: { paidAt: "asc" } }, project: { select: { name: true } } },
    }),
    prisma.companyProfile.findUnique({ where: { id: 1 } }),
  ]);
  const overdue = (inv.status === "SENT" || inv.status === "PARTIAL") && inv.dueDate < new Date();
  const contact = inv.company?.contacts[0];
  const buf = await renderDocPdf({
    kind: "INVOICE",
    number: inv.number,
    title: inv.project ? `Project: ${inv.project.name}` : null,
    status: overdue ? "OVERDUE" : inv.status,
    currency: inv.currency,
    issueDate: inv.issueDate,
    secondDate: { label: "Due date", value: inv.dueDate },
    company: {
      name: profile?.name ?? "SERPTRIX", tagline: profile?.tagline ?? "", email: profile?.email, phone: profile?.phone, website: profile?.website,
      address: profile?.address, taxNumber: profile?.taxNumber, bankDetails: profile?.bankDetails,
    },
    client: {
      name: inv.company?.name,
      contact: contact ? [contact.firstName, contact.lastName].filter(Boolean).join(" ") : null,
      email: inv.company?.email ?? contact?.email,
      phone: inv.company?.phone ?? contact?.phone,
      address: inv.company ? inv.company.address ?? [inv.company.city, inv.company.country].filter(Boolean).join(", ") : null,
    },
    items: inv.items.map((i) => ({ description: i.description, quantity: i.quantity.toNumber(), unitPrice: i.unitPrice.toNumber(), amount: i.amount.toNumber() })),
    subtotal: inv.subtotal.toNumber(),
    discountLabel: inv.discountType === "PERCENT" ? `${inv.discountValue.toNumber()}%` : "fixed",
    discountAmount: inv.discountAmount.toNumber(),
    taxRate: inv.taxRate.toNumber(),
    taxAmount: inv.taxAmount.toNumber(),
    total: inv.total.toNumber(),
    amountPaid: inv.amountPaid.toNumber(),
    payments: inv.payments.map((p) => ({ paidAt: p.paidAt, method: PAYMENT_METHOD_LABELS[p.method], amount: p.amount.toNumber(), reference: p.reference })),
    notes: inv.notes,
    terms: profile?.paymentTerms,
  });
  return pdfResponse(buf, `${inv.number}.pdf`, req.nextUrl.searchParams.get("download") !== "1");
});
