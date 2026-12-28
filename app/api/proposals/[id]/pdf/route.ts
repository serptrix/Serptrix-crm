import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { findProposalForUser } from "@/lib/proposals-server";
import { pdfResponse, renderDocPdf } from "@/lib/pdf/document-pdf";
import { contactName } from "@/lib/utils";

export const runtime = "nodejs";

export const GET = route({ module: "proposals" }, async ({ user, req, params }) => {
  await findProposalForUser(user, params.id);
  const [p, profile] = await Promise.all([
    prisma.proposal.findUniqueOrThrow({
      where: { id: params.id },
      include: { items: { orderBy: { order: "asc" } }, company: true, contact: true },
    }),
    prisma.companyProfile.findUnique({ where: { id: 1 } }),
  ]);
  const buf = await renderDocPdf({
    kind: "PROPOSAL",
    number: p.number,
    title: p.title,
    status: p.status,
    currency: p.currency,
    issueDate: p.issueDate,
    secondDate: { label: "Valid until", value: p.validUntil },
    company: { name: profile?.name ?? "SERPTRIX", tagline: profile?.tagline ?? "", email: profile?.email, phone: profile?.phone, website: profile?.website, address: profile?.address, taxNumber: profile?.taxNumber },
    client: {
      name: p.company?.name,
      contact: p.contact ? contactName(p.contact) : null,
      email: p.contact?.email ?? p.company?.email,
      phone: p.contact?.phone ?? p.company?.phone,
      address: p.company ? p.company.address ?? [p.company.city, p.company.country].filter(Boolean).join(", ") : null,
    },
    items: p.items.map((i) => ({ description: i.description, quantity: i.quantity.toNumber(), unitPrice: i.unitPrice.toNumber(), amount: i.amount.toNumber() })),
    subtotal: p.subtotal.toNumber(),
    discountLabel: p.discountType === "PERCENT" ? `${p.discountValue.toNumber()}%` : "fixed",
    discountAmount: p.discountAmount.toNumber(),
    taxRate: p.taxRate.toNumber(),
    taxAmount: p.taxAmount.toNumber(),
    total: p.total.toNumber(),
    notes: p.notes,
    terms: p.terms,
  });
  return pdfResponse(buf, `${p.number}.pdf`, req.nextUrl.searchParams.get("download") !== "1");
});
