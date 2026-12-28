import Link from "next/link";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { projectScope, proposalScope } from "@/lib/scope";
import { invoiceDefaults } from "@/lib/invoice-page";
import { PageHeader } from "@/components/shared/page-header";
import { InvoiceEditor, type InvoiceFormValues } from "@/components/invoices/invoice-editor";
import { emptyItem } from "@/lib/doc-form";

export const metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ proposalId?: string; projectId?: string }> }) {
  const user = await requirePage("invoices", { write: true });
  const sp = await searchParams;
  const defaults = await invoiceDefaults();
  const proposal = sp.proposalId
    ? await prisma.proposal.findFirst({ where: { AND: [proposalScope(user), { id: sp.proposalId }] }, include: { items: { orderBy: { order: "asc" } }, company: { select: { name: true } }, invoices: { where: { deletedAt: null }, select: { total: true } } } })
    : null;
  const project = sp.projectId
    ? await prisma.project.findFirst({ where: { AND: [projectScope(user), { id: sp.projectId }] }, include: { company: { select: { name: true } } } })
    : proposal?.dealId
      ? await prisma.project.findFirst({ where: { dealId: proposal.dealId, deletedAt: null }, include: { company: { select: { name: true } } } })
      : null;

  // From a proposal: copy its lines. If it's already been partly invoiced, suggest the remaining balance as one line.
  let items: InvoiceFormValues["items"] = [emptyItem()];
  let note = "";
  if (proposal) {
    const invoiced = proposal.invoices.reduce((a, i) => a + i.total.toNumber(), 0);
    if (invoiced > 0 && invoiced < proposal.total.toNumber()) {
      items = [{ serviceId: "", description: `Balance for proposal ${proposal.number} – ${proposal.title}`, quantity: "1", unitPrice: String(Math.round((proposal.total.toNumber() - invoiced) * 100) / 100) }];
      note = `Final invoice for proposal ${proposal.number}.`;
    } else {
      items = proposal.items.map((i) => ({ serviceId: i.serviceId ?? "", description: i.description, quantity: String(i.quantity.toNumber()), unitPrice: String(i.unitPrice.toNumber()) }));
    }
  } else if (project?.budget) {
    items = [{ serviceId: "", description: `${project.name} – advance (50%)`, quantity: "1", unitPrice: String(Math.round(project.budget.toNumber() / 2)) }];
  }
  const fromProposalLines = proposal && items.length === proposal.items.length && proposal.invoices.length === 0;

  return (
    <>
      <PageHeader title="New invoice" breadcrumb={<><Link href="/invoices" className="hover:underline">Invoices</Link> / New</>} description={proposal ? `Prefilled from proposal ${proposal.number}.` : "Bill a client, with partial payments tracked against it."} />
      <InvoiceEditor
        initial={{
          ...defaults,
          companyId: proposal?.companyId ?? project?.companyId ?? "",
          currency: (proposal?.currency ?? project?.currency ?? defaults.currency) as InvoiceFormValues["currency"],
          discountType: fromProposalLines ? proposal.discountType : "PERCENT",
          discountValue: fromProposalLines ? String(proposal.discountValue.toNumber()) : "0",
          taxRate: proposal ? String(proposal.taxRate.toNumber()) : defaults.taxRate,
          notes: note,
          items,
        }}
        companyName={proposal?.company?.name ?? project?.company?.name ?? null}
        links={{ proposal: proposal ? { id: proposal.id, number: proposal.number } : null, project: project ? { id: project.id, name: project.name } : null, dealId: proposal?.dealId ?? project?.dealId ?? null }}
      />
    </>
  );
}
