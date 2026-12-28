import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarDays, FileText, FolderKanban, Handshake, Wallet, CircleDollarSign, CalendarClock, Receipt } from "lucide-react";
import { startOfDay } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { invoiceScope } from "@/lib/scope";
import { canAccess, canWrite } from "@/lib/rbac";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TD, TH, NumTD } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { InvoiceStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { InvoiceActions, RemovePaymentButton } from "@/components/invoices/invoice-actions";
import { fmtDate, fmtDateTime, money } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("invoices");
  const i = await prisma.invoice.findFirst({ where: { AND: [invoiceScope(user), { id: (await params).id }] }, select: { number: true } });
  return { title: i ? `Invoice ${i.number}` : "Invoice" };
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("invoices");
  const { id } = await params;
  const row = await prisma.invoice.findFirst({
    where: { AND: [invoiceScope(user), { id }] },
    include: {
      items: { orderBy: { order: "asc" } },
      payments: { orderBy: { paidAt: "desc" }, include: { recordedBy: { select: { name: true } } } },
      company: { select: { id: true, name: true } },
      proposal: { select: { id: true, number: true } },
      project: { select: { id: true, name: true } },
      deal: { select: { id: true, title: true } },
      createdBy: { select: { name: true } },
    },
  });
  if (!row) notFound();
  const inv = plain(row);
  const status = invoiceDisplayStatus(inv);
  const balance = Math.max(0, Math.round((inv.total - inv.amountPaid) * 100) / 100);
  const paidPct = inv.total > 0 ? Math.min(100, (inv.amountPaid / inv.total) * 100) : 0;
  const overdueDays = status === "OVERDUE" ? Math.floor((startOfDay(new Date()).getTime() - startOfDay(new Date(inv.dueDate)).getTime()) / 864e5) : 0;
  const r = user.role;
  const write = canWrite(r, "invoices");

  const info = [
    { icon: Building2, label: "Client", value: inv.company && <Link href={`/companies/${inv.company.id}`} className="text-link hover:underline">{inv.company.name}</Link> },
    { icon: FolderKanban, label: "Project", value: inv.project && <Link href={`/projects/${inv.project.id}`} className="text-link hover:underline">{inv.project.name}</Link> },
    { icon: FileText, label: "Proposal", value: inv.proposal && (canAccess(r, "proposals") ? <Link href={`/proposals/${inv.proposal.id}`} className="text-link hover:underline">{inv.proposal.number}</Link> : inv.proposal.number) },
    { icon: Handshake, label: "Deal", value: inv.deal && (canAccess(r, "deals") ? <Link href={`/deals/${inv.deal.id}`} className="text-link hover:underline">{inv.deal.title}</Link> : inv.deal.title) },
    { icon: CalendarDays, label: "Issued", value: fmtDate(inv.issueDate) },
    { icon: CalendarDays, label: "Sent", value: inv.sentAt ? fmtDateTime(inv.sentAt) : null },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-small text-text-muted"><Link href="/invoices" className="hover:underline">Invoices</Link> / {inv.number}</p>
          <h1 className="num font-heading text-h3 text-heading md:text-h2">{inv.number}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-ui text-text-muted">
            {inv.company && <span className="font-medium text-text">{inv.company.name}</span>}
            <InvoiceStatusBadge status={status} />
            <span>by {inv.createdBy?.name ?? "—"}</span>
          </div>
        </div>
        <InvoiceActions id={inv.id} number={inv.number} status={inv.status} balance={balance} currency={inv.currency} hasPayments={inv.payments.length > 0} />
      </div>

      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Invoice total" value={money(inv.total, inv.currency)} icon={Receipt} />
        <KpiCard label="Paid" value={money(inv.amountPaid, inv.currency)} icon={Wallet} tone="success" hint={`${inv.payments.length} payment${inv.payments.length === 1 ? "" : "s"}`} />
        <KpiCard label="Balance due" value={money(balance, inv.currency)} icon={CircleDollarSign} tone={status === "OVERDUE" ? "danger" : balance > 0 ? "accent" : "success"} />
        <KpiCard label="Due date" value={fmtDate(inv.dueDate)} icon={CalendarClock} tone={status === "OVERDUE" ? "danger" : "navy"} hint={status === "OVERDUE" ? `${overdueDays} day${overdueDays === 1 ? "" : "s"} overdue` : undefined} />
      </div>

      <Card className="mt-6">
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <span className="text-small font-semibold text-heading">Payment progress</span>
          <Progress value={paidPct} className="h-3 flex-1" tone={paidPct >= 100 ? "success" : "accent"} />
          <span className="num text-small text-text-muted">{Math.round(paidPct)}% paid</span>
        </CardContent>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-6">
          <Card className="overflow-hidden">
            <Table>
              <thead><tr><TH>Description</TH><TH className="text-right">Qty</TH><TH className="text-right">Unit price</TH><TH className="text-right">Amount</TH></tr></thead>
              <tbody>
                {inv.items.map((i) => (
                  <tr key={i.id} className="border-b border-line-subtle">
                    <TD className="font-medium text-heading">{i.description}</TD>
                    <NumTD>{i.quantity}</NumTD>
                    <NumTD>{money(i.unitPrice, inv.currency)}</NumTD>
                    <NumTD className="font-semibold text-heading">{money(i.amount, inv.currency)}</NumTD>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="ml-auto grid max-w-sm gap-2 p-6 text-ui">
              <div className="flex justify-between"><span className="text-text-muted">Subtotal</span><span className="num">{money(inv.subtotal, inv.currency)}</span></div>
              {inv.discountAmount > 0 && <div className="flex justify-between"><span className="text-text-muted">Discount</span><span className="num">-{money(inv.discountAmount, inv.currency)}</span></div>}
              {inv.taxRate > 0 && <div className="flex justify-between"><span className="text-text-muted">Tax ({inv.taxRate}%)</span><span className="num">{money(inv.taxAmount, inv.currency)}</span></div>}
              <div className="mt-1 flex items-center justify-between rounded-md bg-accent px-3 py-2.5 text-accent-foreground">
                <span className="font-heading font-bold">Total</span>
                <span className="num font-numeric text-kpi-sm font-extrabold">{money(inv.total, inv.currency)}</span>
              </div>
            </div>
            {inv.notes && <div className="border-t border-line-subtle p-6"><p className="text-label uppercase text-text-muted">Notes</p><p className="mt-1 whitespace-pre-line text-ui">{inv.notes}</p></div>}
          </Card>
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
            <CardContent className="pt-4">
              {inv.payments.length === 0 ? (
                <EmptyState icon={Wallet} title="No payments yet" description={inv.status === "DRAFT" ? "Mark the invoice as sent to start recording payments." : "Record advances and part-payments as they arrive."} className="py-6" />
              ) : (
                <ul className="grid gap-2">
                  {inv.payments.map((p) => (
                    <li key={p.id} className="flex items-start gap-3 rounded-md border border-line-subtle px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="num font-semibold text-heading">{money(p.amount, inv.currency)}</p>
                        <p className="text-small text-text-muted">{fmtDate(p.paidAt)} · {PAYMENT_METHOD_LABELS[p.method]}{p.reference ? ` · ${p.reference}` : ""}</p>
                        {p.recordedBy && <p className="text-xs text-text-subtle">Recorded by {p.recordedBy.name}</p>}
                      </div>
                      {write && <RemovePaymentButton id={p.id} label={`${money(p.amount, inv.currency)} on ${fmtDate(p.paidAt)}`} />}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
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
        </div>
      </div>
    </>
  );
}
