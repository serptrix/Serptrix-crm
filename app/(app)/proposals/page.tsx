import Link from "next/link";
import { FileText, Send, Percent, Trophy, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { startOfMonth, subDays } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { proposalScope } from "@/lib/scope";
import { canWrite } from "@/lib/rbac";
import { getLookups } from "@/lib/lookups";
import { getRates, toUsd } from "@/lib/currency";
import { ROLE_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TD, TH, TR, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ProposalStatusBadge } from "@/components/shared/badges";
import { cn, fmtDate, money, number, pct } from "@/lib/utils";

export const metadata = { title: "Proposals" };
const PAGE = 40;

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("proposals");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const scope = proposalScope(user);
  const where: Prisma.ProposalWhereInput = {
    AND: [
      scope,
      like ? { OR: [{ number: like }, { title: like }, { company: { name: like } }] } : {},
      sp.status === "EXPIRED" ? { status: "SENT", validUntil: { lt: new Date() } } : sp.status ? { status: sp.status as never } : {},
      sp.owner ? { createdById: sp.owner } : {},
      sp.currency ? { currency: sp.currency } : {},
    ],
  };
  const since = subDays(new Date(), 90);
  const [rows, total, all, { users }, rates] = await Promise.all([
    prisma.proposal.findMany({
      where,
      orderBy: { issueDate: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { company: { select: { name: true } }, createdBy: { select: { name: true } }, deal: { select: { id: true, title: true } } },
    }),
    prisma.proposal.count({ where }),
    prisma.proposal.findMany({ where: scope, select: { status: true, total: true, currency: true, issueDate: true, respondedAt: true } }),
    getLookups(),
    getRates(),
  ]);
  const usd = (p: { total: { toNumber(): number }; currency: string }) => toUsd(p.total.toNumber(), p.currency, rates);
  const sent = all.filter((p) => p.status === "SENT");
  const decided = all.filter((p) => (p.status === "ACCEPTED" || p.status === "REJECTED") && p.issueDate >= since);
  const accepted = decided.filter((p) => p.status === "ACCEPTED").length;
  const monthStart = startOfMonth(new Date());
  const wonMonth = all.filter((p) => p.status === "ACCEPTED" && p.respondedAt && p.respondedAt >= monthStart).reduce((a, p) => a + usd(p), 0);
  const owners = users.filter((u) => ["SALES_EXECUTIVE", "SALES_MANAGER", "ADMIN"].includes(u.role));
  const canCreate = canWrite(user.role, "proposals");
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Proposals"
        description="Quotes with line items, discounts and tax, exported as branded PDFs"
        actions={canCreate && <Button asChild><Link href="/proposals/new"><Plus /> New proposal</Link></Button>}
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Awaiting response" value={money(sent.reduce((a, p) => a + usd(p), 0), "USD", { compact: true })} icon={Send} hint={`${sent.length} sent proposals`} href="/proposals?status=SENT" />
        <KpiCard label="Acceptance rate" value={decided.length ? pct((accepted / decided.length) * 100, 0) : "—"} icon={Percent} tone="accent" hint={`${accepted} of ${decided.length} decided · 90 days`} />
        <KpiCard label="Accepted this month" value={money(wonMonth, "USD", { compact: true })} icon={Trophy} tone="success" href="/proposals?status=ACCEPTED" />
        <KpiCard label="Drafts" value={number(all.filter((p) => p.status === "DRAFT").length)} icon={FileText} href="/proposals?status=DRAFT" hint="Not sent yet" />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search number, title or client…" />
        <FilterSelect param="status" label="Status" options={[{ value: "DRAFT", label: "Draft" }, { value: "SENT", label: "Sent" }, { value: "EXPIRED", label: "Sent · expired" }, { value: "ACCEPTED", label: "Accepted" }, { value: "REJECTED", label: "Rejected" }]} />
        {user.role !== "SALES_EXECUTIVE" && <FilterSelect param="owner" label="Created by" options={owners.map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role]}` }))} />}
        <FilterSelect param="currency" label="Currency" options={["USD", "PKR", "GBP", "AED"].map((c) => ({ value: c, label: c }))} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={sp.q || sp.status ? "No proposals match" : "No proposals yet"}
            description="Create one from a deal so the client, contact and value are filled in for you."
            action={canCreate ? <Button asChild><Link href="/proposals/new"><Plus /> New proposal</Link></Button> : undefined}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Proposal</TH>
                <TH className="hidden md:table-cell">Client</TH>
                <TH>Status</TH>
                <TH className="text-right">Total</TH>
                <TH className="hidden sm:table-cell">Issued</TH>
                <TH className="hidden lg:table-cell">Valid until</TH>
                <TH className="hidden xl:table-cell">Created by</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const expired = p.status === "SENT" && p.validUntil && p.validUntil < now;
                return (
                  <TR key={p.id}>
                    <TD className="max-w-[340px]">
                      <Link href={`/proposals/${p.id}`} className="block truncate font-semibold text-heading hover:underline">{p.title}</Link>
                      <p className="num text-small text-text-muted">{p.number}{p.deal ? ` · ${p.deal.title}` : ""}</p>
                    </TD>
                    <TD className="hidden max-w-[220px] truncate md:table-cell">{p.company?.name ?? "—"}</TD>
                    <TD><ProposalStatusBadge status={p.status} /></TD>
                    <NumTD className="whitespace-nowrap font-semibold text-heading">{money(p.total.toNumber(), p.currency)}</NumTD>
                    <TD className="num hidden whitespace-nowrap sm:table-cell">{fmtDate(p.issueDate)}</TD>
                    <TD className={cn("num hidden whitespace-nowrap lg:table-cell", expired && "font-semibold text-danger-text")}>{fmtDate(p.validUntil)}{expired ? " · expired" : ""}</TD>
                    <TD className="hidden xl:table-cell">{p.createdBy ? <span className="flex items-center gap-2 whitespace-nowrap"><Avatar name={p.createdBy.name} size="xs" />{p.createdBy.name}</span> : "—"}</TD>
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
