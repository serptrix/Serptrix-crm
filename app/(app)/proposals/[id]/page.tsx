import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarDays, Handshake, Receipt, UserRound, Target } from "lucide-react";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { proposalScope } from "@/lib/scope";
import { canAccess } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TD, TH, NumTD } from "@/components/ui/table";
import { MiniList } from "@/components/shared/mini-list";
import { ProposalStatusBadge, InvoiceStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { ProposalActions } from "@/components/proposals/proposal-actions";
import { Timeline } from "@/components/records/timeline";
import { contactName, fmtDate, fmtDateTime, money } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("proposals");
  const p = await prisma.proposal.findFirst({ where: { AND: [proposalScope(user), { id: (await params).id }] }, select: { number: true } });
  return { title: p ? `Proposal ${p.number}` : "Proposal" };
}

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("proposals");
  const { id } = await params;
  const row = await prisma.proposal.findFirst({
    where: { AND: [proposalScope(user), { id }] },
    include: {
      items: { orderBy: { order: "asc" }, include: { service: { select: { name: true } } } },
      company: { select: { id: true, name: true } },
      contact: { select: { id: true, firstName: true, lastName: true, email: true } },
      deal: { select: { id: true, title: true } },
      lead: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      invoices: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
    },
  });
  if (!row) notFound();
  const p = plain(row);
  const activities = await prisma.activity.findMany({
    where: { OR: [{ subject: { contains: p.number } }], ...(p.dealId ? { dealId: p.dealId } : p.companyId ? { companyId: p.companyId } : {}) },
    orderBy: { occurredAt: "desc" },
    take: 30,
    include: { user: { select: { name: true } } },
  });
  const r = user.role;
  const expired = p.status === "SENT" && p.validUntil && new Date(p.validUntil) < new Date();

  const info = [
    { icon: Building2, label: "Client", value: p.company && <Link href={`/companies/${p.company.id}`} className="text-link hover:underline">{p.company.name}</Link> },
    { icon: UserRound, label: "Contact", value: p.contact && <Link href={`/contacts/${p.contact.id}`} className="text-link hover:underline">{contactName(p.contact)}</Link> },
    { icon: Handshake, label: "Deal", value: p.deal && <Link href={`/deals/${p.deal.id}`} className="text-link hover:underline">{p.deal.title}</Link> },
    { icon: Target, label: "Lead", value: p.lead && (canAccess(r, "leads") ? <Link href={`/leads/${p.lead.id}`} className="text-link hover:underline">{p.lead.name}</Link> : p.lead.name) },
    { icon: CalendarDays, label: "Issued", value: fmtDate(p.issueDate) },
    { icon: CalendarDays, label: "Valid until", value: p.validUntil ? <span className={expired ? "font-semibold text-danger-text" : undefined}>{fmtDate(p.validUntil)}{expired ? " (expired)" : ""}</span> : null },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-small text-text-muted"><Link href="/proposals" className="hover:underline">Proposals</Link> / {p.number}</p>
          <h1 className="font-heading text-h3 text-heading md:text-h2">{p.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-ui text-text-muted">
            <span className="num font-semibold text-text">{p.number}</span>
            <ProposalStatusBadge status={p.status} />
            <span>by {p.createdBy?.name ?? "—"}</span>
            {p.sentAt && <span>· sent {fmtDateTime(p.sentAt)}</span>}
            {p.respondedAt && <span>· {p.status.toLowerCase()} {fmtDateTime(p.respondedAt)}</span>}
          </div>
        </div>
        <ProposalActions id={p.id} number={p.number} status={p.status} hasInvoice={p.invoices.length > 0} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between bg-navy-900 px-6 py-4 text-white">
            <div>
              <p className="font-heading text-h4 font-extrabold tracking-[0.06em]">SERPTRIX</p>
              <p className="text-small text-navy-200">Proposal for {p.company?.name ?? "client"}</p>
            </div>
            <p className="num font-heading text-h4 font-bold text-accent">{p.number}</p>
          </div>
          <div className="h-1 bg-accent" />
          <Table>
            <thead>
              <tr><TH>Description</TH><TH className="text-right">Qty</TH><TH className="text-right">Unit price</TH><TH className="text-right">Amount</TH></tr>
            </thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={i.id} className="border-b border-line-subtle">
                  <TD>
                    <p className="font-medium text-heading">{i.description}</p>
                    {i.service && i.service.name !== i.description && <p className="text-small text-text-muted">{i.service.name}</p>}
                  </TD>
                  <NumTD>{i.quantity}</NumTD>
                  <NumTD>{money(i.unitPrice, p.currency)}</NumTD>
                  <NumTD className="font-semibold text-heading">{money(i.amount, p.currency)}</NumTD>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="ml-auto grid max-w-sm gap-2 p-6 text-ui">
            <div className="flex justify-between"><span className="text-text-muted">Subtotal</span><span className="num">{money(p.subtotal, p.currency)}</span></div>
            {p.discountAmount > 0 && <div className="flex justify-between"><span className="text-text-muted">Discount {p.discountType === "PERCENT" ? `(${p.discountValue}%)` : ""}</span><span className="num">-{money(p.discountAmount, p.currency)}</span></div>}
            {p.taxRate > 0 && <div className="flex justify-between"><span className="text-text-muted">Tax ({p.taxRate}%)</span><span className="num">{money(p.taxAmount, p.currency)}</span></div>}
            <div className="mt-1 flex items-center justify-between rounded-md bg-accent px-3 py-2.5 text-accent-foreground">
              <span className="font-heading font-bold">Total</span>
              <span className="num font-numeric text-kpi-sm font-extrabold">{money(p.total, p.currency)}</span>
            </div>
          </div>
          {(p.notes || p.terms) && (
            <div className="grid grid-cols-1 gap-4 border-t border-line-subtle p-6 md:grid-cols-2">
              {p.notes && <div><p className="text-label uppercase text-text-muted">Notes</p><p className="mt-1 whitespace-pre-line text-ui">{p.notes}</p></div>}
              {p.terms && <div><p className="text-label uppercase text-text-muted">Terms</p><p className="mt-1 whitespace-pre-line text-ui">{p.terms}</p></div>}
            </div>
          )}
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <dl className="grid gap-3">
                {info.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                    <dt className="w-20 shrink-0 text-small text-text-muted">{label}</dt>
                    <dd className="min-w-0 break-words text-ui text-text">{value || <span className="text-text-muted">—</span>}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          {canAccess(r, "invoices") && (
            <Card>
              <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
              <CardContent className="pt-4">
                <MiniList icon={Receipt} empty={p.status === "ACCEPTED" ? "No invoices yet" : "Invoices can be raised once accepted"} items={p.invoices.map((i) => ({ id: i.id, href: `/invoices/${i.id}`, title: i.number, meta: `Due ${fmtDate(i.dueDate)}`, badge: <InvoiceStatusBadge status={invoiceDisplayStatus(i)} />, right: money(i.total, i.currency) }))} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>History</CardTitle></CardHeader>
            <CardContent className="pt-4"><Timeline items={activities} /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
