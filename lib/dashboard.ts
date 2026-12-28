import "server-only";
import { addDays, eachDayOfInterval, endOfDay, format, startOfDay, startOfMonth, differenceInCalendarDays, eachWeekOfInterval, startOfWeek } from "date-fns";
import { prisma } from "./prisma";
import type { CurrentUser } from "./session";
import { activityScope, dealScope, leadScope, taskScope } from "./scope";
import { getRates, toUsd } from "./currency";

export async function salesDashboard(user: CurrentUser, from: Date, to: Date) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const monthStart = startOfMonth(now);
  const leadBase = leadScope(user);
  const dealBase = dealScope(user);
  const taskBase = taskScope(user);
  const rates = await getRates();

  const [
    newToday, dueToday, overdue, openDeals, wonMonth, rangeLeads, rangeWon, bySource, stages, recent, todaysFollowUps,
  ] = await Promise.all([
    prisma.lead.count({ where: { AND: [leadBase, { createdAt: { gte: todayStart, lte: todayEnd } }] } }),
    prisma.task.count({ where: { AND: [taskBase, { status: { not: "DONE" }, dueAt: { gte: todayStart, lte: todayEnd }, projectId: null }] } }),
    prisma.task.count({ where: { AND: [taskBase, { status: { not: "DONE" }, dueAt: { lt: todayStart }, projectId: null }] } }),
    prisma.deal.findMany({ where: { AND: [dealBase, { stage: { isWon: false, isLost: false } }] }, select: { value: true, currency: true, probability: true, stageId: true } }),
    prisma.deal.findMany({ where: { AND: [dealBase, { stage: { isWon: true }, wonAt: { gte: monthStart } }] }, select: { value: true, currency: true } }),
    prisma.lead.findMany({ where: { AND: [leadBase, { createdAt: { gte: from, lte: to } }] }, select: { createdAt: true, stage: { select: { isWon: true, isLost: true } } } }),
    prisma.deal.findMany({
      where: { AND: [dealBase, { stage: { isWon: true }, wonAt: { gte: from, lte: to } }] },
      select: { value: true, currency: true, ownerId: true },
    }),
    prisma.lead.groupBy({ by: ["sourceId"], where: { AND: [leadBase, { createdAt: { gte: from, lte: to } }] }, _count: { _all: true } }),
    prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
    prisma.activity.findMany({
      where: activityScope(user),
      orderBy: { occurredAt: "desc" },
      take: 14,
      include: { user: { select: { name: true } }, lead: { select: { id: true, name: true } }, deal: { select: { id: true, title: true } }, company: { select: { id: true, name: true } } },
    }),
    prisma.task.findMany({
      where: { AND: [taskBase, { status: { not: "DONE" }, dueAt: { lte: todayEnd }, projectId: null }] },
      orderBy: { dueAt: "asc" },
      take: 8,
      include: { lead: { select: { id: true, name: true, company: true } }, assignee: { select: { name: true } } },
    }),
  ]);

  const sources = await prisma.leadSource.findMany();
  const pipelineTotal = openDeals.reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0);
  const pipelineWeighted = openDeals.reduce((a, d) => a + (toUsd(d.value.toNumber(), d.currency, rates) * d.probability) / 100, 0);
  const wonMonthValue = wonMonth.reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0);
  const rangeWonCount = rangeLeads.filter((l) => l.stage.isWon).length;
  const rangeClosed = rangeLeads.filter((l) => l.stage.isWon || l.stage.isLost).length;
  const conversion = rangeLeads.length ? (rangeWonCount / rangeLeads.length) * 100 : 0;
  const winRate = rangeClosed ? (rangeWonCount / rangeClosed) * 100 : 0;

  // leads over time
  const days = differenceInCalendarDays(to, from);
  let trend: { label: string; leads: number; won: number }[];
  if (days <= 45) {
    trend = eachDayOfInterval({ start: from, end: to }).map((d) => {
      const key = format(d, "yyyy-MM-dd");
      const items = rangeLeads.filter((l) => format(l.createdAt, "yyyy-MM-dd") === key);
      return { label: format(d, days <= 7 ? "EEE d" : "d MMM"), leads: items.length, won: items.filter((l) => l.stage.isWon).length };
    });
  } else {
    trend = eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 }).map((w) => {
      const end = addDays(w, 7);
      const items = rangeLeads.filter((l) => l.createdAt >= w && l.createdAt < end);
      return { label: format(startOfWeek(w, { weekStartsOn: 1 }), "d MMM"), leads: items.length, won: items.filter((l) => l.stage.isWon).length };
    });
  }

  // pipeline by stage (open deals, USD)
  const pipelineByStage = stages
    .filter((s) => !s.isWon && !s.isLost)
    .map((s) => ({
      stage: s.name,
      tone: s.tone,
      value: Math.round(openDeals.filter((d) => d.stageId === s.id).reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0)),
      count: openDeals.filter((d) => d.stageId === s.id).length,
    }))
    .filter((s) => s.count > 0);

  // leaderboard
  const sellerWhere = user.teamIds === null ? { role: { in: ["SALES_EXECUTIVE", "SALES_MANAGER"] as ("SALES_EXECUTIVE" | "SALES_MANAGER")[] } } : { id: { in: user.teamIds } };
  const sellers = await prisma.user.findMany({ where: { ...sellerWhere, active: true, deletedAt: null }, select: { id: true, name: true, monthlyRevenueTarget: true } });
  const [leadCounts, actCounts] = await Promise.all([
    prisma.lead.groupBy({ by: ["ownerId"], where: { deletedAt: null, createdAt: { gte: from, lte: to }, ownerId: { in: sellers.map((s) => s.id) } }, _count: { _all: true } }),
    prisma.activity.groupBy({ by: ["userId"], where: { occurredAt: { gte: from, lte: to }, userId: { in: sellers.map((s) => s.id) }, type: { in: ["CALL", "EMAIL", "WHATSAPP", "MEETING"] } }, _count: { _all: true } }),
  ]);
  const leaderboard = sellers
    .map((s) => {
      const wonDeals = rangeWon.filter((d) => d.ownerId === s.id);
      return {
        id: s.id,
        name: s.name,
        revenue: Math.round(wonDeals.reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0)),
        won: wonDeals.length,
        leads: leadCounts.find((l) => l.ownerId === s.id)?._count._all ?? 0,
        activities: actCounts.find((a) => a.userId === s.id)?._count._all ?? 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.won - a.won || b.activities - a.activities);

  return {
    kpis: {
      newToday,
      dueToday,
      overdue,
      pipelineTotal: Math.round(pipelineTotal),
      pipelineWeighted: Math.round(pipelineWeighted),
      openDeals: openDeals.length,
      wonMonthValue: Math.round(wonMonthValue),
      wonMonthCount: wonMonth.length,
      conversion,
      winRate,
      rangeLeads: rangeLeads.length,
      rangeWonValue: Math.round(rangeWon.reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0)),
    },
    trend,
    bySource: bySource.map((s) => ({ name: sources.find((x) => x.id === s.sourceId)?.name ?? "Unknown", value: s._count._all })),
    pipelineByStage,
    leaderboard,
    recent,
    todaysFollowUps,
  };
}

export async function projectDashboard(user: CurrentUser) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const weekEnd = endOfDay(addDays(now, 7));
  const mine = user.role === "PROJECT_MANAGER" ? { managerId: user.id } : {};
  const [projects, tasksDue, tasksOverdue, milestones, recent, unpaid] = await Promise.all([
    prisma.project.findMany({
      where: { deletedAt: null, ...mine },
      include: { company: { select: { name: true } }, milestones: { select: { completed: true } }, tasks: { where: { deletedAt: null }, select: { status: true } } },
      orderBy: { deadline: "asc" },
    }),
    prisma.task.count({ where: { AND: [taskScope(user), { status: { not: "DONE" }, dueAt: { gte: todayStart, lte: endOfDay(now) } }] } }),
    prisma.task.count({ where: { AND: [taskScope(user), { status: { not: "DONE" }, dueAt: { lt: todayStart } }] } }),
    prisma.milestone.findMany({
      where: { completed: false, dueDate: { lte: weekEnd }, project: { deletedAt: null, ...mine, status: { in: ["IN_PROGRESS", "NOT_STARTED"] } } },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { dueDate: "asc" },
      take: 8,
    }),
    prisma.activity.findMany({
      where: activityScope(user),
      orderBy: { occurredAt: "desc" },
      take: 12,
      include: { user: { select: { name: true } }, lead: { select: { id: true, name: true } }, deal: { select: { id: true, title: true } }, company: { select: { id: true, name: true } } },
    }),
    prisma.invoice.count({ where: { deletedAt: null, status: { in: ["SENT", "PARTIAL"] }, project: mine } }),
  ]);
  const active = projects.filter((p) => p.status === "IN_PROGRESS" || p.status === "NOT_STARTED");
  const late = active.filter((p) => p.deadline && p.deadline < now);
  const byStatus = ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"].map((s) => ({ name: s, value: projects.filter((p) => p.status === s).length })).filter((s) => s.value);
  return { projects: active.slice(0, 8), activeCount: active.length, lateCount: late.length, tasksDue, tasksOverdue, milestones, recent, byStatus, unpaid };
}

