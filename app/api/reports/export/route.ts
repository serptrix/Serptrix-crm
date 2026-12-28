import { format } from "date-fns";
import { route, badRequest } from "@/lib/api";
import { resolveRange } from "@/lib/date-range";
import { buildReports, REPORTS, type ReportKey } from "@/lib/reports";
import { csvResponse, toCsv } from "@/lib/csv";
import { ROLE_LABELS } from "@/lib/constants";
import { audit } from "@/lib/audit";

export const GET = route({ module: "reports", action: "export" }, async ({ user, req }) => {
  const sp = Object.fromEntries(req.nextUrl.searchParams) as Record<string, string>;
  const report = (sp.report ?? "source") as ReportKey;
  if (!(report in REPORTS)) throw badRequest("Unknown report.");
  const { from, to } = resolveRange(sp, "90d");
  const r = await buildReports(user, from, to);
  const breakdownCsv = (label: string, rows: typeof r.bySource) =>
    toCsv([label, "Leads", "Qualified+", "Won", "Lost", "Conversion %", "Revenue (USD)"], rows.map((x) => [x.name, x.leads, x.qualified, x.won, x.lost, x.conversion, x.revenue]));
  const csv =
    report === "source" ? breakdownCsv("Source", r.bySource)
    : report === "service" ? breakdownCsv("Service", r.byService)
    : report === "owner" ? breakdownCsv("Owner", r.byOwner)
    : report === "funnel" ? toCsv(["Stage", "Leads reaching stage", "Step conversion %"], r.funnel.map((f, i) => [f.name, f.value, i ? Math.round((f.value / Math.max(1, r.funnel[i - 1].value)) * 100) : 100]))
    : report === "monthly" ? toCsv(["Month", "New leads", "Deals won", "Revenue (USD)"], r.monthly.map((m) => [m.month, m.leads, m.deals, m.revenue]))
    : report === "execs" ? toCsv(["Name", "Role", "Leads", "Activities", "Calls", "Meetings", "Deals won", "Revenue (USD)", "Avg deal (USD)", "Lead conversion %", "Revenue target (USD)", "Target achieved %"], r.execs.map((e) => [e.name, ROLE_LABELS[e.role as keyof typeof ROLE_LABELS], e.leads, e.activities, e.calls, e.meetings, e.dealsWon, e.revenue, e.avgDeal, e.conversion, e.revenueTarget, e.targetPct]))
    : toCsv(["Reason", "Lost leads", "Lost deals", "Lost deal value (USD)", "Share %"], r.lost.map((l) => [l.reason, l.leads, l.deals, l.dealValue, l.share]));
  await audit(user.id, "EXPORT", "Report", null, `Exported report "${REPORTS[report]}"`);
  return csvResponse(`${report}-report-${format(from, "yyyyMMdd")}-${format(to, "yyyyMMdd")}.csv`, csv);
});
