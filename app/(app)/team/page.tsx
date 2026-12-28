import { endOfDay, startOfDay, startOfMonth } from "date-fns";
import { Users, UserCheck, Briefcase, CircleDollarSign } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { canDo } from "@/lib/rbac";
import { ROLE_LABELS } from "@/lib/constants";
import { getRates, toUsd } from "@/lib/currency";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { Card } from "@/components/ui/card";
import { Table, TD, TH, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AddMemberButton, MemberActions, type TeamMember } from "@/components/team/team-dialogs";
import { ago, money, number, pct } from "@/lib/utils";

export const metadata = { title: "Team" };

const ROLE_TONE = { ADMIN: "navy", SALES_MANAGER: "info", SALES_EXECUTIVE: "neutral", PROJECT_MANAGER: "warning" } as const;

export default async function TeamPage() {
  const user = await requirePage("team");
  const canManage = canDo(user.role, "manageUsers");
  const canTargets = canDo(user.role, "editTargets");
  const now = new Date();
  const monthStart = startOfMonth(now);
  const [users, rates] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null, ...(user.teamIds ? { id: { in: user.teamIds } } : {}) },
      orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
      include: { manager: { select: { name: true } } },
    }),
    getRates(),
  ]);
  const ids = users.map((u) => u.id);
  const [leadCounts, wonDeals, callsToday, openLeads] = await Promise.all([
    prisma.lead.groupBy({ by: ["ownerId"], where: { ownerId: { in: ids }, deletedAt: null, createdAt: { gte: monthStart } }, _count: true }),
    prisma.deal.findMany({ where: { ownerId: { in: ids }, deletedAt: null, wonAt: { gte: monthStart }, stage: { isWon: true } }, select: { ownerId: true, value: true, currency: true } }),
    prisma.activity.groupBy({ by: ["userId"], where: { userId: { in: ids }, type: "CALL", occurredAt: { gte: startOfDay(now), lte: endOfDay(now) } }, _count: true }),
    prisma.lead.groupBy({ by: ["ownerId"], where: { ownerId: { in: ids }, deletedAt: null, stage: { isWon: false, isLost: false } }, _count: true }),
  ]);
  const managers = (await prisma.user.findMany({ where: { role: "SALES_MANAGER", active: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }));
  const rows = users.map((u) => {
    const revenue = wonDeals.filter((d) => d.ownerId === u.id).reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0);
    const target = u.monthlyRevenueTarget.toNumber();
    return {
      u,
      member: {
        id: u.id, name: u.name, email: u.email, role: u.role, title: u.title, phone: u.phone, active: u.active, managerId: u.managerId,
        dailyCallTarget: u.dailyCallTarget, dailyActivityTarget: u.dailyActivityTarget, monthlyLeadTarget: u.monthlyLeadTarget, monthlyRevenueTarget: target,
      } satisfies TeamMember,
      leadsMonth: leadCounts.find((c) => c.ownerId === u.id)?._count ?? 0,
      openLeads: openLeads.find((c) => c.ownerId === u.id)?._count ?? 0,
      calls: callsToday.find((c) => c.userId === u.id)?._count ?? 0,
      revenue,
      revenuePct: target ? (revenue / target) * 100 : 0,
      sells: u.role === "SALES_EXECUTIVE" || u.role === "SALES_MANAGER",
    };
  });
  const active = users.filter((u) => u.active);
  const teamRevenue = rows.reduce((a, r) => a + r.revenue, 0);
  const teamTarget = rows.filter((r) => r.u.active && r.sells).reduce((a, r) => a + r.member.monthlyRevenueTarget, 0);

  return (
    <>
      <PageHeader
        title="Team"
        description={user.teamIds ? "Your sales team, this month's progress and targets." : "Everyone with access to the CRM, their roles and targets."}
        actions={canManage ? <AddMemberButton managers={managers} selfId={user.id} /> : undefined}
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active members" value={number(active.length)} icon={Users} hint={users.length > active.length ? `${users.length - active.length} deactivated` : undefined} />
        <KpiCard label="Sales people" value={number(active.filter((u) => u.role === "SALES_EXECUTIVE" || u.role === "SALES_MANAGER").length)} icon={UserCheck} />
        <KpiCard label="Project managers" value={number(active.filter((u) => u.role === "PROJECT_MANAGER").length)} icon={Briefcase} />
        <KpiCard label="Revenue vs target (month)" value={money(teamRevenue, "USD", { compact: true })} icon={CircleDollarSign} tone="accent" hint={teamTarget ? `${pct((teamRevenue / teamTarget) * 100, 0)} of ${money(teamTarget, "USD", { compact: true })}` : "No targets set"} />
      </div>

      <Card className="mt-6 overflow-hidden">
        <Table>
          <thead>
            <tr>
              <TH>Member</TH>
              <TH>Role</TH>
              <TH className="hidden lg:table-cell">Reports to</TH>
              <TH className="hidden text-right md:table-cell">Open leads</TH>
              <TH className="hidden text-right md:table-cell">Leads (month)</TH>
              <TH className="hidden text-right xl:table-cell">Calls today</TH>
              <TH className="hidden w-[190px] sm:table-cell">Revenue target (month)</TH>
              <TH className="hidden 2xl:table-cell">Last sign-in</TH>
              <TH className="w-12"><span className="sr-only">Actions</span></TH>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ u, member, leadsMonth, openLeads: open, calls, revenue, revenuePct, sells }) => (
              <tr key={u.id} className={`border-b border-line-subtle last:border-0 ${u.active ? "" : "opacity-60"}`}>
                <TD>
                  <span className="flex items-center gap-3">
                    <Avatar name={u.name} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold text-heading">{u.name}</span>
                        {u.id === user.id && <Badge tone="navy">You</Badge>}
                        {!u.active && <Badge tone="danger">Deactivated</Badge>}
                      </span>
                      <span className="block truncate text-small text-text-muted">{u.title ? `${u.title} · ` : ""}{u.email}</span>
                    </span>
                  </span>
                </TD>
                <TD><Badge tone={ROLE_TONE[u.role]}>{ROLE_LABELS[u.role]}</Badge></TD>
                <TD className="hidden text-text lg:table-cell">{u.manager?.name ?? <span className="text-text-muted">—</span>}</TD>
                <NumTD className="hidden md:table-cell">{sells ? number(open) : "—"}</NumTD>
                <NumTD className="hidden md:table-cell">{sells ? <>{number(leadsMonth)}<span className="text-text-muted"> / {u.monthlyLeadTarget}</span></> : "—"}</NumTD>
                <NumTD className="hidden xl:table-cell">{sells ? <>{number(calls)}<span className="text-text-muted"> / {u.dailyCallTarget}</span></> : "—"}</NumTD>
                <TD className="hidden sm:table-cell">
                  {sells && member.monthlyRevenueTarget ? (
                    <div>
                      <div className="mb-1 flex justify-between gap-2 text-xs">
                        <span className="num font-semibold text-heading">{money(revenue, "USD", { compact: true })}</span>
                        <span className="num text-text-muted">of {money(member.monthlyRevenueTarget, "USD", { compact: true })}</span>
                      </div>
                      <Progress value={revenuePct} tone={revenuePct >= 100 ? "success" : "accent"} />
                    </div>
                  ) : <span className="text-small text-text-muted">{sells ? "No target" : "—"}</span>}
                </TD>
                <TD className="hidden text-small text-text-muted 2xl:table-cell">{u.lastLoginAt ? ago(u.lastLoginAt) : "Never"}</TD>
                <TD><MemberActions member={member} managers={managers} selfId={user.id} canManage={canManage} canTargets={canTargets && sells} /></TD>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
