import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { proposalScope } from "@/lib/scope";
import { PageHeader } from "@/components/shared/page-header";
import { ProposalEditor, type ProposalFormValues } from "@/components/proposals/proposal-editor";

export const metadata = { title: "Edit proposal" };

export default async function EditProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("proposals", { write: true });
  const { id } = await params;
  const p = await prisma.proposal.findFirst({
    where: { AND: [proposalScope(user), { id }] },
    include: {
      items: { orderBy: { order: "asc" } },
      deal: { select: { id: true, title: true } },
      company: { select: { name: true, contacts: { where: { deletedAt: null }, select: { id: true, firstName: true, lastName: true } } } },
    },
  });
  if (!p) notFound();
  if (p.status === "ACCEPTED") redirect(`/proposals/${p.id}`);
  return (
    <>
      <PageHeader
        title={`Edit ${p.number}`}
        breadcrumb={<><Link href="/proposals" className="hover:underline">Proposals</Link> / <Link href={`/proposals/${p.id}`} className="hover:underline">{p.number}</Link> / Edit</>}
      />
      <ProposalEditor
        id={p.id}
        initial={{
          title: p.title,
          companyId: p.companyId ?? "",
          contactId: p.contactId ?? "",
          currency: p.currency as ProposalFormValues["currency"],
          issueDate: format(p.issueDate, "yyyy-MM-dd"),
          validUntil: p.validUntil ? format(p.validUntil, "yyyy-MM-dd") : "",
          discountType: p.discountType,
          discountValue: String(p.discountValue.toNumber()),
          taxRate: String(p.taxRate.toNumber()),
          notes: p.notes ?? "",
          terms: p.terms ?? "",
          items: p.items.map((i) => ({ serviceId: i.serviceId ?? "", description: i.description, quantity: String(i.quantity.toNumber()), unitPrice: String(i.unitPrice.toNumber()) })),
        }}
        companyName={p.company?.name}
        contacts={p.company?.contacts ?? []}
        deal={p.deal}
        leadId={p.leadId}
      />
    </>
  );
}
