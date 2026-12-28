import { Target, Trophy, Percent, CircleDollarSign, XCircle } from "lucide-react";
import { requirePage } from "@/lib/session";
import { resolveRange } from "@/lib/date-range";
import { buildReports, type BreakdownRow } from "@/lib/reports";
import { ROLE_LABELS, STAGE_TONE_CLASSES } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TD, TH, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { BarSeriesChart, DonutChart, FunnelSteps } from "@/components/charts/charts";
import { CsvLink } from "@/components/reports/csv-link";
import { money, number, pct } from "@/lib/utils";

export const metadata = { title: "Reports" };

function BreakdownTable({ rows, label }: { rows: BreakdownRow[]; label: string }) {
  if (!rows.length) return <EmptyState title="No leads in this period" className="py-8" />;
  return (
    <Table>
      <thead>
        <tr><TH>{label}</TH><TH className="text-right">Leads</TH><TH className="hidden text-right 2xl:table-cell">Qualified+</TH><TH className="text-right">Won</TH><TH className="text-right">Conv.</TH><TH className="text-right">Revenue</TH></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-line-subtle last:border-0">
            <TD className="max-w-[200px] truncate font-medium text-heading">{r.name}</TD>
            <NumTD>{number(r.leads)}</NumTD>
            <NumTD className="hidden 2xl:table-cell">{number(r.qualified)}</NumTD>
            <NumTD>{number(r.won)}</NumTD>
            <NumTD>{pct(r.conversion)}</NumTD>
            <NumTD className="font-semibold text-heading">{r.revenue ? money(r.revenue, "USD", { compact: true }) : "—"}</NumTD>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("reports");
  const sp = await searchParams;
  const { from, to, label } = resolveRange(sp, "90d");
  const r = await buildReports(user, from, to);
  const conv = r.totals.leads ? (r.totals.won / r.totals.leads) * 100 : 0;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Sales performance · ${label}. All money is converted to USD.`}
        actions={<DateRangeFilter label={label} fallback="90d" />}
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="New leads" value={number(r.totals.leads)} icon={Target} />
        <KpiCard label="Leads won" value={number(r.totals.won)} icon={Trophy} tone="success" />
        <KpiCard label="Lead conversion" value={pct(conv)} icon={Percent} tone="accent" />
        <KpiCard label="Revenue won" value={money(r.totals.revenue, "USD", { compact: true })} icon={CircleDollarSign} hint={`${r.totals.dealsWon} deals`} />
        <KpiCard label="Leads lost" value={number(r.totals.lost)} icon={XCircle} tone={r.totals.lost ? "danger" : "navy"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader><CardTitle>Sales by month · last 12 months</CardTitle><CsvLink report="monthly" /></CardHeader>
          <CardContent className="pt-4">
            <BarSeriesChart data={r.monthly} xKey="month" bars={[{ key: "revenue", name: "Revenue won" }]} unit="usd" height={280} yWidth={56} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Conversion funnel</CardTitle><CsvLink report="funnel" /></CardHeader>
          <CardContent className="pt-4">
            {r.totals.leads ? (
              <>
                <FunnelSteps steps={r.funnel.map((f) => ({ name: f.name, value: f.value, color: STAGE_TONE_CLASSES[f.tone].bar }))} />
                <p className="mt-3 text-small text-text-muted">Leads created in the period that reached each stage. {number(r.totals.lost)} lost leads count only at the first step.</p>
              </>
            ) : <EmptyState title="No leads in this period" className="py-8" />}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Leads by source</CardTitle><CsvLink report="source" /></CardHeader>
          <CardContent className="pt-4">
            {r.bySource.length > 0 && <div className="mb-4"><DonutChart data={r.bySource.map((s) => ({ name: s.name, value: s.leads }))} height={190} /></div>}
            <BreakdownTable rows={r.bySource} label="Source" />
          </CardContent>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Leads by service</CardTitle><CsvLink report="service" /></CardHeader>
          <CardContent className="pt-4">
            {r.byService.length > 0 && (
              <div className="mb-4">
                <BarSeriesChart data={r.byService.slice(0, 8)} xKey="name" bars={[{ key: "leads", name: "Leads" }, { key: "won", name: "Won" }]} layout="vertical" height={Math.max(160, r.byService.slice(0, 8).length * 36)} yWidth={130} />
              </div>
            )}
            <BreakdownTable rows={r.byService} label="Service" />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader><CardTitle>Executive performance</CardTitle><CsvLink report="execs" /></CardHeader>
        <CardContent className="pt-2">
          {r.execs.length === 0 ? <EmptyState title="No sales team members" className="py-8" /> : (
            <Table>
              <thead>
                <tr>
                  <TH>Person</TH>
                  <TH className="text-right">Leads</TH>
                  <TH className="hidden text-right md:table-cell">Calls</TH>
                  <TH className="hidden text-right md:table-cell">Activities</TH>
                  <TH className="text-right">Won</TH>
                  <TH className="text-right">Revenue</TH>
                  <TH className="hidden text-right lg:table-cell">Avg deal</TH>
                  <TH className="hidden text-right sm:table-cell">Conv.</TH>
                  <TH className="hidden w-[200px] xl:table-cell">Revenue target ({r.months} mo)</TH>
                </tr>
              </thead>
              <tbody>
                {r.execs.map((e, i) => (
                  <tr key={e.id} className="border-b border-line-subtle last:border-0">
                    <TD>
                      <span className="flex items-center gap-2.5">
                        <span className={`num grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i === 0 && e.revenue > 0 ? "bg-accent text-accent-foreground" : "bg-surface-muted text-text-muted"}`}>{i + 1}</span>
                        <Avatar name={e.name} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-heading">{e.name}</span>
                          <span className="block text-xs text-text-muted">{ROLE_LABELS[e.role as keyof typeof ROLE_LABELS]}</span>
                        </span>
                      </span>
                    </TD>
                    <NumTD>{number(e.leads)}</NumTD>
                    <NumTD className="hidden md:table-cell">{number(e.calls)}</NumTD>
                    <NumTD className="hidden md:table-cell">{number(e.activities)}</NumTD>
                    <NumTD>{number(e.dealsWon)}</NumTD>
                    <NumTD className="font-semibold text-heading">{money(e.revenue, "USD", { compact: true })}</NumTD>
                    <NumTD className="hidden lg:table-cell">{e.avgDeal ? money(e.avgDeal, "USD", { compact: true }) : "—"}</NumTD>
                    <NumTD className="hidden sm:table-cell">{pct(e.conversion)}</NumTD>
                    <TD className="hidden xl:table-cell">
                      {e.revenueTarget ? (
                        <div>
                          <div className="mb-1 flex justify-between text-xs"><span className="text-text-muted">{money(e.revenueTarget, "USD", { compact: true })}</span><span className="num font-semibold text-heading">{pct(e.targetPct, 0)}</span></div>
                          <Progress value={e.targetPct} tone={e.targetPct >= 100 ? "success" : "accent"} />
                        </div>
                      ) : <span className="text-small text-text-muted">No target</span>}
                    </TD>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Leads by owner</CardTitle><CsvLink report="owner" /></CardHeader>
          <CardContent className="pt-2"><BreakdownTable rows={r.byOwner} label="Owner" /></CardContent>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Lost reason analysis</CardTitle><CsvLink report="lost" /></CardHeader>
          <CardContent className="pt-4">
            {r.lost.length === 0 ? <EmptyState title="Nothing lost in this period" className="py-8" /> : (
              <>
                <BarSeriesChart data={r.lost.map((l) => ({ reason: l.reason, leads: l.leads, deals: l.deals }))} xKey="reason" bars={[{ key: "leads", name: "Lost leads" }, { key: "deals", name: "Lost deals" }]} stacked layout="vertical" height={Math.max(160, r.lost.length * 36)} yWidth={150} />
                <Table className="mt-4">
                  <thead><tr><TH>Reason</TH><TH className="text-right">Leads</TH><TH className="text-right">Deals</TH><TH className="hidden text-right sm:table-cell">Deal value</TH><TH className="text-right">Share</TH></tr></thead>
                  <tbody>
                    {r.lost.map((l) => (
                      <tr key={l.reason} className="border-b border-line-subtle last:border-0">
                        <TD className="font-medium text-heading">{l.reason}</TD>
                        <NumTD>{l.leads}</NumTD>
                        <NumTD>{l.deals}</NumTD>
                        <NumTD className="hidden sm:table-cell">{l.dealValue ? money(l.dealValue, "USD", { compact: true }) : "—"}</NumTD>
                        <NumTD className="font-semibold text-heading">{pct(l.share, 0)}</NumTD>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
