import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { invoiceScope } from "@/lib/scope";
import { PageHeader } from "@/components/shared/page-header";
import { InvoiceEditor, type InvoiceFormValues } from "@/components/invoices/invoice-editor";

export const metadata = { title: "Edit invoice" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("invoices", { write: true });
  const { id } = await params;
  const inv = await prisma.invoice.findFirst({
    where: { AND: [invoiceScope(user), { id }] },
    include: { items: { orderBy: { order: "asc" } }, company: { select: { name: true } }, proposal: { select: { id: true, number: true } }, project: { select: { id: true, name: true } } },
  });
  if (!inv) notFound();
  if (inv.status === "PAID" || inv.status === "CANCELLED") redirect(`/invoices/${inv.id}`);
  return (
    <>
      <PageHeader title={`Edit ${inv.number}`} breadcrumb={<><Link href="/invoices" className="hover:underline">Invoices</Link> / <Link href={`/invoices/${inv.id}`} className="hover:underline">{inv.number}</Link> / Edit</>} />
      <InvoiceEditor
        id={inv.id}
        amountPaid={inv.amountPaid.toNumber()}
        initial={{
          companyId: inv.companyId ?? "",
          currency: inv.currency as InvoiceFormValues["currency"],
          issueDate: format(inv.issueDate, "yyyy-MM-dd"),
          dueDate: format(inv.dueDate, "yyyy-MM-dd"),
          discountType: inv.discountType,
          discountValue: String(inv.discountValue.toNumber()),
          taxRate: String(inv.taxRate.toNumber()),
          notes: inv.notes ?? "",
          items: inv.items.map((i) => ({ serviceId: "", description: i.description, quantity: String(i.quantity.toNumber()), unitPrice: String(i.unitPrice.toNumber()) })),
        }}
        companyName={inv.company?.name}
        links={{ proposal: inv.proposal, project: inv.project, dealId: inv.dealId }}
      />
    </>
  );
}
