import "server-only";
import { eachMonthOfInterval, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { prisma } from "./prisma";
import { activityScope, dealScope, leadScope } from "./scope";
import { getLookups } from "./lookups";
import { getRates, toUsd } from "./currency";
import type { CurrentUser } from "./session";

export type BreakdownRow = { id: string; name: string; leads: number; qualified: number; won: number; lost: number; conversion: number; revenue: number };
export type ExecRow = {
  id: string; name: string; role: string; leads: number; activities: number; calls: number; meetings: number; dealsWon: number; revenue: number; conversion: number;
  revenueTarget: number; targetPct: number; avgDeal: number;
};
export type LostRow = { reason: string; leads: number; deals: number; dealValue: number; share: number };

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function buildReports(user: CurrentUser, from: Date, to: Date) {
  const [lookups, rates] = await Promise.all([getLookups(), getRates()]);
  const usd = (v: { toNumber(): number } | number, cur: string) => toUsd(typeof v === "number" ? v : v.toNumber(), cur, rates);
  const range = { gte: from, lte: to };

  const [leads, wonDeals, lostDeals, acts, monthlyWon, monthlyLeads] = await Promise.all([
    prisma.lead.findMany({
      where: { AND: [leadScope(user), { createdAt: range }] },
      select: { sourceId: true, serviceId: true, ownerId: true, lostReason: true, stage: { select: { order: true, tone: true, isWon: true, isLost: true } } },
    }),
    prisma.deal.findMany({
      where: { AND: [dealScope(user), { wonAt: range, stage: { isWon: true } }] },
      select: { value: true, currency: true, serviceId: true, ownerId: true, lead: { select: { sourceId: true } } },
    }),
    prisma.deal.findMany({ where: { AND: [dealScope(user), { closedAt: range, stage: { isLost: true } }] }, select: { lostReason: true, value: true, currency: true } }),
    prisma.activity.groupBy({ by: ["userId", "type"], where: { AND: [activityScope(user), { occurredAt: range, type: { in: ["CALL", "EMAIL", "WHATSAPP", "MEETING"] } }] }, _count: true }),
    prisma.deal.findMany({
      where: { AND: [dealScope(user), { wonAt: { gte: startOfMonth(subMonths(to, 11)), lte: endOfMonth(to) }, stage: { isWon: true } }] },
      select: { value: true, currency: true, wonAt: true },
    }),
    prisma.lead.findMany({ where: { AND: [leadScope(user), { createdAt: { gte: startOfMonth(subMonths(to, 11)), lte: endOfMonth(to) } }] }, select: { createdAt: true } }),
  ]);
  const qualifiedOrder = lookups.stages.find((s) => s.tone === "QUALIFIED")?.order ?? 2;

  function breakdown(key: "sourceId" | "serviceId" | "ownerId", names: { id: string; name: string }[], revenueOf: (d: (typeof wonDeals)[number]) => string | null | undefined): BreakdownRow[] {
    const rows = new Map<string, BreakdownRow>();
    const get = (id: string | null) => {
      const k = id ?? "none";
      if (!rows.has(k)) rows.set(k, { id: k, name: names.find((n) => n.id === id)?.name ?? (key === "ownerId" ? "Unassigned" : "Not set"), leads: 0, qualified: 0, won: 0, lost: 0, conversion: 0, revenue: 0 });
      return rows.get(k)!;
    };
    for (const l of leads) {
      const r = get(l[key]);
      r.leads++;
      if (!l.stage.isLost && l.stage.order >= qualifiedOrder) r.qualified++;
      if (l.stage.isWon) r.won++;
      if (l.stage.isLost) r.lost++;
    }
    for (const d of wonDeals) get(revenueOf(d) ?? null).revenue += usd(d.value, d.currency);
    return [...rows.values()]
      .map((r) => ({ ...r, conversion: r.leads ? round1((r.won / r.leads) * 100) : 0, revenue: Math.round(r.revenue) }))
      .sort((a, b) => b.leads - a.leads || b.revenue - a.revenue);
  }

  const bySource = breakdown("sourceId", lookups.sources, (d) => d.lead?.sourceId);
  const byService = breakdown("serviceId", lookups.services, (d) => d.serviceId);
  const byOwner = breakdown("ownerId", lookups.users, (d) => d.ownerId);

  // Funnel: leads created in the period that reached at least each stage (lost leads are reported separately)
  const openStages = lookups.stages.filter((s) => !s.isLost);
  const funnel = openStages.map((s) => ({
    name: s.name,
    tone: s.tone,
    value: leads.filter((l) => !l.stage.isLost && l.stage.order >= s.order).length + (s.order === openStages[0]?.order ? leads.filter((l) => l.stage.isLost).length : 0),
  }));

  // Sales by month (always the 12 months ending with the selected period)
  const months = eachMonthOfInterval({ start: startOfMonth(subMonths(to, 11)), end: startOfMonth(to) });
  const monthly = months.map((m) => {
    const key = format(m, "yyyy-MM");
    const won = monthlyWon.filter((d) => d.wonAt && format(d.wonAt, "yyyy-MM") === key);
    return {
      month: format(m, "MMM yy"),
      revenue: Math.round(won.reduce((a, d) => a + usd(d.value, d.currency), 0)),
      deals: won.length,
      leads: monthlyLeads.filter((l) => format(l.createdAt, "yyyy-MM") === key).length,
    };
  });

  // Executive performance
  const sellers = await prisma.user.findMany({
    where: { role: { in: ["SALES_EXECUTIVE", "SALES_MANAGER"] }, deletedAt: null, ...(user.teamIds ? { id: { in: user.teamIds } } : {}) },
    select: { id: true, name: true, role: true, monthlyRevenueTarget: true },
    orderBy: { name: "asc" },
  });
  const months_ = Math.max(1, Math.round((to.getTime() - from.getTime()) / (30.44 * 864e5)));
  const execs: ExecRow[] = sellers.map((u) => {
    const own = acts.filter((a) => a.userId === u.id);
    const myLeads = leads.filter((l) => l.ownerId === u.id);
    const myWon = wonDeals.filter((d) => d.ownerId === u.id);
    const revenue = Math.round(myWon.reduce((a, d) => a + usd(d.value, d.currency), 0));
    const target = u.monthlyRevenueTarget.toNumber() * months_;
    return {
      id: u.id, name: u.name, role: u.role,
      leads: myLeads.length,
      activities: own.reduce((a, c) => a + c._count, 0),
      calls: own.find((c) => c.type === "CALL")?._count ?? 0,
      meetings: own.find((c) => c.type === "MEETING")?._count ?? 0,
      dealsWon: myWon.length,
      revenue,
      conversion: myLeads.length ? round1((myLeads.filter((l) => l.stage.isWon).length / myLeads.length) * 100) : 0,
      revenueTarget: Math.round(target),
      targetPct: target ? round1((revenue / target) * 100) : 0,
      avgDeal: myWon.length ? Math.round(revenue / myWon.length) : 0,
    };
  }).sort((a, b) => b.revenue - a.revenue);

  // Lost reasons
  const lostMap = new Map<string, LostRow>();
  const lr = (reason: string | null) => {
    const k = reason || "No reason given";
    if (!lostMap.has(k)) lostMap.set(k, { reason: k, leads: 0, deals: 0, dealValue: 0, share: 0 });
    return lostMap.get(k)!;
  };
  for (const l of leads) if (l.stage.isLost) lr(l.lostReason).leads++;
  for (const d of lostDeals) { const r = lr(d.lostReason); r.deals++; r.dealValue += usd(d.value, d.currency); }
  const lostTotal = [...lostMap.values()].reduce((a, r) => a + r.leads + r.deals, 0);
  const lost = [...lostMap.values()]
    .map((r) => ({ ...r, dealValue: Math.round(r.dealValue), share: lostTotal ? round1(((r.leads + r.deals) / lostTotal) * 100) : 0 }))
    .sort((a, b) => b.leads + b.deals - (a.leads + a.deals));

  const totals = {
    leads: leads.length,
    won: leads.filter((l) => l.stage.isWon).length,
    lost: leads.filter((l) => l.stage.isLost).length,
    revenue: Math.round(wonDeals.reduce((a, d) => a + usd(d.value, d.currency), 0)),
    dealsWon: wonDeals.length,
  };
  return { bySource, byService, byOwner, funnel, monthly, execs, lost, totals, months: months_ };
}

export const REPORTS = {
  source: "Leads by source",
  service: "Leads by service",
  owner: "Leads by owner",
  funnel: "Conversion funnel",
  monthly: "Sales by month",
  execs: "Executive performance",
  lost: "Lost reasons",
} as const;
export type ReportKey = keyof typeof REPORTS;
