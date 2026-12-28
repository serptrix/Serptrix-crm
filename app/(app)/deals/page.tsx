import Link from "next/link";
import { Handshake, Wallet, Scale, Trophy, CalendarClock } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { endOfMonth, startOfDay, startOfMonth } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { dealScope } from "@/lib/scope";
import { getLookups } from "@/lib/lookups";
import { getRates, toUsd } from "@/lib/currency";
import { ROLE_LABELS, STAGE_TONE_CLASSES } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TD, TH, TR, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { KpiCard } from "@/components/shared/kpi-card";
import { StagePill } from "@/components/shared/stage-pill";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { NewDealButton } from "@/components/deals/deal-actions";
import { cn, fmtDate, money, number } from "@/lib/utils";

export const metadata = { title: "Deals" };
const PAGE = 40;
const SORTS: Record<string, Prisma.DealOrderByWithRelationInput> = {
  close: { expectedCloseDate: { sort: "asc", nulls: "last" } },
  value: { value: "desc" },
  newest: { createdAt: "desc" },
  probability: { probability: "desc" },
};

export default async function DealsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("deals");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const today = startOfDay(new Date());
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const status = sp.status ?? "all";
  const where: Prisma.DealWhereInput = {
    AND: [
      dealScope(user),
      like ? { OR: [{ title: like }, { company: { name: like } }, { contact: { firstName: like } }, { contact: { lastName: like } }] } : {},
      status === "open" ? { stage: { isWon: false, isLost: false } } : status === "won" ? { stage: { isWon: true } } : status === "lost" ? { stage: { isLost: true } } : {},
      sp.stage ? { stageId: sp.stage } : {},
      sp.owner ? { ownerId: sp.owner === "none" ? null : sp.owner } : {},
      sp.service ? { serviceId: sp.service } : {},
      sp.currency ? { currency: sp.currency } : {},
      sp.close === "overdue" ? { expectedCloseDate: { lt: today }, stage: { isWon: false, isLost: false } } : {},
      sp.close === "month" ? { expectedCloseDate: { gte: startOfMonth(today), lte: endOfMonth(today) } } : {},
    ],
  };
  const [rows, total, all, lookups, rates] = await Promise.all([
    prisma.deal.findMany({
      where,
      orderBy: [SORTS[sp.sort ?? "close"] ?? SORTS.close, { id: "asc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { stage: true, company: { select: { id: true, name: true } }, owner: { select: { name: true } }, service: { select: { name: true } } },
    }),
    prisma.deal.count({ where }),
    prisma.deal.findMany({ where: { AND: [dealScope(user), { stage: { isLost: false } }] }, select: { value: true, currency: true, probability: true, stageId: true, wonAt: true, stage: { select: { isWon: true } } } }),
    getLookups(),
    getRates(),
  ]);

  // Pipeline summary (open deals, all currencies normalised to USD)
  const byStage = new Map<string, { count: number; value: number; weighted: number }>();
  let pipeline = 0, weighted = 0, wonMonth = 0;
  const monthStart = startOfMonth(today);
  for (const d of all) {
    const usd = toUsd(d.value.toNumber(), d.currency, rates);
    if (d.stage.isWon) {
      if (d.wonAt && d.wonAt >= monthStart) wonMonth += usd;
      continue;
    }
    pipeline += usd;
    weighted += (usd * d.probability) / 100;
    const s = byStage.get(d.stageId) ?? { count: 0, value: 0, weighted: 0 };
    s.count++; s.value += usd; s.weighted += (usd * d.probability) / 100;
    byStage.set(d.stageId, s);
  }
  const openStages = lookups.stages.filter((s) => !s.isWon && !s.isLost && byStage.has(s.id));
  const maxStage = Math.max(1, ...openStages.map((s) => byStage.get(s.id)!.value));
  const overdue = await prisma.deal.count({ where: { AND: [dealScope(user), { expectedCloseDate: { lt: today }, stage: { isWon: false, isLost: false } }] } });
  const owners = lookups.users.filter((u) => ["SALES_EXECUTIVE", "SALES_MANAGER", "ADMIN"].includes(u.role));

  return (
    <>
      <PageHeader title="Deals" description="Opportunities with value, probability and expected close" actions={<NewDealButton />} />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Open pipeline" value={money(pipeline, "USD", { compact: true })} icon={Wallet} hint={`${all.filter((d) => !d.stage.isWon).length} open deals · USD`} />
        <KpiCard label="Weighted pipeline" value={money(weighted, "USD", { compact: true })} icon={Scale} tone="accent" hint="Value × probability" />
        <KpiCard label="Won this month" value={money(wonMonth, "USD", { compact: true })} icon={Trophy} tone="success" />
        <KpiCard label="Past expected close" value={number(overdue)} icon={CalendarClock} tone={overdue ? "danger" : "navy"} href="/deals?close=overdue" hint="Open deals to re-date or close" />
      </div>

      {openStages.length > 0 && (
        <Card className="mt-6">
          <CardHeader><CardTitle>Weighted pipeline by stage</CardTitle></CardHeader>
          <CardContent className="grid gap-3 pt-4">
            {openStages.map((s) => {
              const v = byStage.get(s.id)!;
              return (
                <Link key={s.id} href={`/deals?stage=${s.id}`} className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-3 rounded-md px-1 py-0.5 hover:bg-navy-50/50 sm:grid-cols-[140px_minmax(0,1fr)_220px] dark:hover:bg-white/5">
                  <StagePill name={s.name} tone={s.tone} className="justify-self-start" />
                  <div className="relative h-3 overflow-hidden rounded-full bg-surface-muted">
                    <div className="absolute inset-y-0 left-0 rounded-full opacity-30" style={{ width: `${(v.value / maxStage) * 100}%`, background: STAGE_TONE_CLASSES[s.tone].bar }} />
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(v.weighted / maxStage) * 100}%`, background: STAGE_TONE_CLASSES[s.tone].bar }} />
                  </div>
                  <p className="num col-span-2 text-small text-text-muted sm:col-span-1 sm:text-right">
                    <span className="font-semibold text-heading">{money(v.weighted, "USD", { compact: true })}</span> of {money(v.value, "USD", { compact: true })} · {v.count} deals
                  </p>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      )}

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search deals or companies…" />
        <FilterSelect param="status" label="Status" options={[{ value: "open", label: "Open" }, { value: "won", label: "Won" }, { value: "lost", label: "Lost" }]} />
        <FilterSelect param="stage" label="Stage" options={lookups.stages.map((s) => ({ value: s.id, label: s.name }))} />
        {user.role !== "SALES_EXECUTIVE" && <FilterSelect param="owner" label="Owner" options={[{ value: "none", label: "Unassigned" }, ...owners.map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role]}` }))]} />}
        <FilterSelect param="service" label="Service" options={lookups.services.map((s) => ({ value: s.id, label: s.name }))} />
        <FilterSelect param="currency" label="Currency" options={lookups.currencies.map((c) => ({ value: c, label: c }))} />
        <FilterSelect param="close" label="Close" options={[{ value: "month", label: "Closing this month" }, { value: "overdue", label: "Past expected close" }]} />
        <FilterSelect param="sort" label="Sort" options={[{ value: "value", label: "Highest value" }, { value: "probability", label: "Probability" }, { value: "newest", label: "Newest" }]} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Handshake} title={sp.q || sp.stage ? "No deals match these filters" : "No deals yet"} description="Deals are created when you convert a qualified lead, or add one directly." action={<NewDealButton />} />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Deal</TH>
                <TH>Stage</TH>
                <TH className="text-right">Value</TH>
                <TH className="hidden text-right md:table-cell">Prob.</TH>
                <TH className="hidden text-right lg:table-cell">Weighted (USD)</TH>
                <TH className="hidden sm:table-cell">Expected close</TH>
                <TH className="hidden xl:table-cell">Service</TH>
                <TH className="hidden lg:table-cell">Owner</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const value = d.value.toNumber();
                const closed = d.stage.isWon || d.stage.isLost;
                const late = !closed && d.expectedCloseDate && d.expectedCloseDate < today;
                return (
                  <TR key={d.id}>
                    <TD className="max-w-[320px]">
                      <Link href={`/deals/${d.id}`} className="block truncate font-semibold text-heading hover:underline">{d.title}</Link>
                      <p className="truncate text-small text-text-muted">{d.company?.name ?? "No company"}</p>
                    </TD>
                    <TD><StagePill name={d.stage.name} tone={d.stage.tone} /></TD>
                    <NumTD className="whitespace-nowrap font-semibold text-heading">{money(value, d.currency)}</NumTD>
                    <NumTD className="hidden md:table-cell">{d.probability}%</NumTD>
                    <NumTD className="hidden lg:table-cell">{d.stage.isLost ? "—" : money((toUsd(value, d.currency, rates) * d.probability) / 100, "USD", { compact: true })}</NumTD>
                    <TD className={cn("num hidden whitespace-nowrap sm:table-cell", late && "font-semibold text-danger-text")}>
                      {d.stage.isWon ? `Won ${fmtDate(d.wonAt)}` : fmtDate(d.expectedCloseDate)}
                      {late && <span className="ml-1 text-small font-normal">(overdue)</span>}
                    </TD>
                    <TD className="hidden xl:table-cell">{d.service?.name ?? "—"}</TD>
                    <TD className="hidden lg:table-cell">{d.owner ? <span className="flex items-center gap-2 whitespace-nowrap"><Avatar name={d.owner.name} size="xs" />{d.owner.name}</span> : <span className="text-text-muted">Unassigned</span>}</TD>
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
