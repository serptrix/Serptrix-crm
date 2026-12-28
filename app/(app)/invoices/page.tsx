import Link from "next/link";
import { Receipt, AlarmClock, Wallet, FileClock, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { startOfDay, startOfMonth } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { invoiceScope } from "@/lib/scope";
import { canDo, canWrite } from "@/lib/rbac";
import { invoiceStatusWhere } from "@/lib/invoices-server";
import { getRates, toUsd } from "@/lib/currency";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TD, TH, TR, NumTD } from "@/components/ui/table";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { InvoiceStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { ExportButton } from "@/components/activities/export-button";
import { cn, fmtDate, money, number } from "@/lib/utils";

export const metadata = { title: "Invoices" };
const PAGE = 40;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("invoices");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const scope = invoiceScope(user);
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.InvoiceWhereInput = {
    AND: [scope, invoiceStatusWhere(sp.status), like ? { OR: [{ number: like }, { company: { name: like } }, { project: { name: like } }] } : {}, sp.currency ? { currency: sp.currency } : {}],
  };
  const today = startOfDay(new Date());
  const [rows, total, open, payments, drafts, rates] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: [{ dueDate: sp.status === "OVERDUE" ? "asc" : "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { company: { select: { name: true } }, project: { select: { id: true, name: true } } },
    }),
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({ where: { AND: [scope, { status: { in: ["SENT", "PARTIAL"] } }] }, select: { total: true, amountPaid: true, currency: true, dueDate: true } }),
    prisma.payment.findMany({ where: { invoice: scope, paidAt: { gte: startOfMonth(today) } }, select: { amount: true, invoice: { select: { currency: true } } } }),
    prisma.invoice.count({ where: { AND: [scope, { status: "DRAFT" }] } }),
    getRates(),
  ]);
  const bal = (i: (typeof open)[number]) => toUsd(i.total.toNumber() - i.amountPaid.toNumber(), i.currency, rates);
  const outstanding = open.reduce((a, i) => a + bal(i), 0);
  const overdueList = open.filter((i) => i.dueDate < today);
  const overdue = overdueList.reduce((a, i) => a + bal(i), 0);
  const collected = payments.reduce((a, p) => a + toUsd(p.amount.toNumber(), p.invoice.currency, rates), 0);
  const canCreate = canWrite(user.role, "invoices");

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Billing, partial payments and what's overdue"
        actions={<>
          {canDo(user.role, "export") && <ExportButton endpoint="/api/invoices/export" />}
          {canCreate && <Button asChild><Link href="/invoices/new"><Plus /> New invoice</Link></Button>}
        </>}
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Outstanding" value={money(outstanding, "USD", { compact: true })} icon={Receipt} hint={`${open.length} open invoices · USD`} href="/invoices?status=OUTSTANDING" />
        <KpiCard label="Overdue" value={money(overdue, "USD", { compact: true })} icon={AlarmClock} tone={overdueList.length ? "danger" : "navy"} hint={`${overdueList.length} invoices past due`} href="/invoices?status=OVERDUE" />
        <KpiCard label="Collected this month" value={money(collected, "USD", { compact: true })} icon={Wallet} tone="success" hint={`${payments.length} payments`} />
        <KpiCard label="Drafts" value={number(drafts)} icon={FileClock} tone="accent" href="/invoices?status=DRAFT" hint="Not sent yet" />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search number, client or project…" />
        <FilterSelect
          param="status"
          label="Status"
          options={[
            { value: "OUTSTANDING", label: "Outstanding (sent + partial)" },
            { value: "OVERDUE", label: "Overdue" },
            { value: "DRAFT", label: "Draft" },
            { value: "SENT", label: "Sent · not due" },
            { value: "PARTIAL", label: "Partially paid" },
            { value: "PAID", label: "Paid" },
            { value: "CANCELLED", label: "Cancelled" },
          ]}
        />
        <FilterSelect param="currency" label="Currency" options={["USD", "PKR", "GBP", "AED"].map((c) => ({ value: c, label: c }))} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Receipt} title={sp.q || sp.status ? "No invoices match" : "No invoices yet"} description="Raise invoices from accepted proposals or from a project." action={canCreate ? <Button asChild><Link href="/invoices/new"><Plus /> New invoice</Link></Button> : undefined} />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Invoice</TH>
                <TH>Status</TH>
                <TH className="text-right">Total</TH>
                <TH className="hidden text-right md:table-cell">Paid</TH>
                <TH className="text-right">Balance</TH>
                <TH className="hidden sm:table-cell">Due</TH>
                <TH className="hidden xl:table-cell">Project</TH>
              </tr>
            </thead>
            <tbody>
              {plain(rows).map((i) => {
                const st = invoiceDisplayStatus(i);
                const balance = i.status === "CANCELLED" ? 0 : Math.max(0, i.total - i.amountPaid);
                return (
                  <TR key={i.id}>
                    <TD className="max-w-[300px]">
                      <Link href={`/invoices/${i.id}`} className="num font-semibold text-heading hover:underline">{i.number}</Link>
                      <p className="truncate text-small text-text-muted">{i.company?.name ?? "—"}</p>
                    </TD>
                    <TD><InvoiceStatusBadge status={st} /></TD>
                    <NumTD className="whitespace-nowrap font-semibold text-heading">{money(i.total, i.currency)}</NumTD>
                    <NumTD className="hidden whitespace-nowrap md:table-cell">{i.amountPaid ? money(i.amountPaid, i.currency) : "—"}</NumTD>
                    <NumTD className={cn("whitespace-nowrap", st === "OVERDUE" && "font-semibold text-danger-text")}>{balance > 0.005 ? money(balance, i.currency) : "—"}</NumTD>
                    <TD className={cn("num hidden whitespace-nowrap sm:table-cell", st === "OVERDUE" && "font-semibold text-danger-text")}>{fmtDate(i.dueDate)}</TD>
                    <TD className="hidden max-w-[220px] truncate xl:table-cell">{i.project ? <Link href={`/projects/${i.project.id}`} className="text-link hover:underline">{i.project.name}</Link> : "—"}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} />
      </Card>
    </>
  );
}
