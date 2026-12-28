import { endOfDay, startOfDay } from "date-fns";
import { Phone, Activity, UserPlus, AlarmClock } from "lucide-react";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { leadScope, taskScope } from "@/lib/scope";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { TodayFollowUps, TodayLeads } from "@/components/leads/today-lists";
import { fmtDate, number } from "@/lib/utils";

export const metadata = { title: "Today's Leads" };

export default async function TodayPage() {
  const user = await requirePage("today");
  const now = new Date();
  const from = startOfDay(now);
  const to = endOfDay(now);
  const [leads, tasks, me, calls, acts] = await Promise.all([
    prisma.lead.findMany({
      where: { AND: [leadScope(user), { createdAt: { gte: from, lte: to } }] },
      orderBy: { createdAt: "desc" },
      include: { stage: { select: { name: true, tone: true } }, source: { select: { name: true } }, service: { select: { name: true } }, owner: { select: { name: true } } },
    }),
    prisma.task.findMany({
      where: { AND: [taskScope(user), { status: { not: "DONE" }, dueAt: { lte: to }, projectId: null }] },
      orderBy: { dueAt: "asc" },
      take: 200,
      include: { lead: { select: { id: true, name: true, company: true, phone: true, whatsapp: true } }, assignee: { select: { name: true } } },
    }),
    prisma.user.findUnique({ where: { id: user.id }, select: { dailyCallTarget: true, dailyActivityTarget: true } }),
    prisma.activity.count({ where: { userId: user.id, type: "CALL", occurredAt: { gte: from, lte: to } } }),
    prisma.activity.count({ where: { userId: user.id, type: { in: ["CALL", "EMAIL", "WHATSAPP", "MEETING"] }, occurredAt: { gte: from, lte: to } } }),
  ]);
  const overdue = tasks.filter((t) => t.dueAt < from).length;
  const showOwner = user.role !== "SALES_EXECUTIVE";
  const callPct = me?.dailyCallTarget ? (calls / me.dailyCallTarget) * 100 : 0;
  const actPct = me?.dailyActivityTarget ? (acts / me.dailyActivityTarget) * 100 : 0;

  return (
    <>
      <PageHeader title="Today's Leads" description={`${fmtDate(now, "EEEE, d MMMM")} · new leads and follow-ups for today`} />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="New today" value={number(leads.length)} icon={UserPlus} tone="accent" />
        <KpiCard label="Follow-ups due" value={number(tasks.length - overdue)} icon={Phone} />
        <KpiCard label="Overdue" value={number(overdue)} icon={AlarmClock} tone={overdue ? "danger" : "navy"} />
        <div className="rounded-lg border border-line-subtle bg-surface p-5 shadow-sm">
          <p className="text-label uppercase text-text-muted">Your daily targets</p>
          <div className="mt-3 grid gap-3">
            <div>
              <div className="mb-1 flex justify-between text-small"><span className="text-text">Calls</span><span className="num font-semibold text-heading">{calls} / {me?.dailyCallTarget ?? 0}</span></div>
              <Progress value={callPct} tone={callPct >= 100 ? "success" : "accent"} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-small"><span className="text-text">All activities</span><span className="num font-semibold text-heading">{acts} / {me?.dailyActivityTarget ?? 0}</span></div>
              <Progress value={actPct} tone={actPct >= 100 ? "success" : "navy"} />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 2xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader className="pb-4">
            <div>
              <CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-text-muted" />Follow up today</CardTitle>
              <CardDescription>Due today and overdue, oldest first</CardDescription>
            </div>
          </CardHeader>
          <div className="border-t border-line-subtle"><TodayFollowUps tasks={plain(tasks)} showOwner={showOwner} /></div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader className="pb-4">
            <div>
              <CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-text-muted" />Added today</CardTitle>
              <CardDescription>Make first contact within the hour</CardDescription>
            </div>
          </CardHeader>
          <div className="border-t border-line-subtle"><TodayLeads leads={plain(leads)} showOwner={showOwner} /></div>
        </Card>
      </div>
    </>
  );
}
