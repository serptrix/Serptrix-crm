import Link from "next/link";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { dealScope, leadScope } from "@/lib/scope";
import { proposalDefaults } from "@/lib/proposal-page";
import { PageHeader } from "@/components/shared/page-header";
import { ProposalEditor } from "@/components/proposals/proposal-editor";
import { emptyItem } from "@/lib/doc-form";

export const metadata = { title: "New proposal" };

export default async function NewProposalPage({ searchParams }: { searchParams: Promise<{ dealId?: string; leadId?: string }> }) {
  const user = await requirePage("proposals", { write: true });
  const sp = await searchParams;
  const defaults = await proposalDefaults();
  const deal = sp.dealId
    ? await prisma.deal.findFirst({
        where: { AND: [dealScope(user), { id: sp.dealId }] },
        include: { company: { include: { contacts: { where: { deletedAt: null }, select: { id: true, firstName: true, lastName: true } } } }, service: true },
      })
    : null;
  const lead = !deal && sp.leadId ? await prisma.lead.findFirst({ where: { AND: [leadScope(user), { id: sp.leadId }] }, include: { service: true } }) : null;
  const service = deal?.service ?? lead?.service;

  return (
    <>
      <PageHeader title="New proposal" breadcrumb={<><Link href="/proposals" className="hover:underline">Proposals</Link> / New</>} description="Add line items from your services; totals update as you type." />
      <ProposalEditor
        initial={{
          ...defaults,
          title: deal?.title ?? (lead ? `${lead.company ?? lead.name} – ${lead.service?.name ?? "Proposal"}` : ""),
          companyId: deal?.companyId ?? lead?.companyId ?? "",
          contactId: deal?.contactId ?? deal?.company?.contacts[0]?.id ?? "",
          currency: (deal?.currency ?? lead?.budgetCurrency ?? defaults.currency) as typeof defaults.currency,
          items: [service ? { serviceId: service.id, description: service.name, quantity: "1", unitPrice: String(deal ? deal.value.toNumber() : service.defaultPrice.toNumber()) } : emptyItem()],
        }}
        companyName={deal?.company?.name ?? null}
        contacts={deal?.company?.contacts ?? []}
        deal={deal ? { id: deal.id, title: deal.title } : null}
        leadId={deal?.leadId ?? lead?.id ?? null}
      />
    </>
  );
}
