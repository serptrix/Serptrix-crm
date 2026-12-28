import type { Prisma } from "@prisma/client";
import { AlarmClock, CalendarCheck, CalendarRange, CheckCircle2 } from "lucide-react";
import { endOfDay, endOfWeek, startOfDay } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { taskScope } from "@/lib/scope";
import { getLookups } from "@/lib/lookups";
import { ROLE_LABELS, TASK_TYPE_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { TaskList } from "@/components/tasks/task-list";
import { TaskCalendar } from "@/components/tasks/task-calendar";
import { NewTaskButton } from "@/components/tasks/new-task-button";
import { TaskViewToggle } from "@/components/tasks/task-view-toggle";
import { number } from "@/lib/utils";

export const metadata = { title: "Follow-ups & Tasks" };
const PAGE = 60;

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("tasks");
  const sp = await searchParams;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const page = Math.max(1, Number(sp.page) || 1);
  const now = new Date();
  const dayStart = startOfDay(now), dayEnd = endOfDay(now);
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const scope = taskScope(user);
  const mineOnly = user.role === "SALES_EXECUTIVE" ? {} : sp.assignee === "me" ? { assigneeId: user.id } : sp.assignee ? { assigneeId: sp.assignee } : {};
  const open = { status: { not: "DONE" as const } };

  const due = sp.due ?? "open";
  const dueWhere: Prisma.TaskWhereInput =
    due === "overdue" ? { ...open, dueAt: { lt: now } }
    : due === "today" ? { ...open, dueAt: { gte: dayStart, lte: dayEnd } }
    : due === "week" ? { ...open, dueAt: { gte: dayStart, lte: weekEnd } }
    : due === "upcoming" ? { ...open, dueAt: { gt: dayEnd } }
    : due === "done" ? { status: "DONE" }
    : due === "all" ? {}
    : open;
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.TaskWhereInput = {
    AND: [
      scope,
      mineOnly,
      dueWhere,
      sp.type ? { type: sp.type as never } : {},
      sp.priority ? { priority: sp.priority as never } : {},
      sp.recurring === "1" ? { recurrence: { not: "NONE" } } : {},
      like ? { OR: [{ title: like }, { description: like }, { lead: { name: like } }, { deal: { title: like } }, { project: { name: like } }] } : {},
    ],
  };
  const base = { AND: [scope, mineOnly] };

  const [rows, total, overdue, today, week, doneToday, { users }] = await Promise.all([
    view === "list"
      ? prisma.task.findMany({
          where,
          orderBy: due === "done" ? { completedAt: "desc" } : [{ dueAt: "asc" }, { id: "asc" }],
          skip: (page - 1) * PAGE,
          take: PAGE,
          include: {
            assignee: { select: { id: true, name: true } },
            lead: { select: { id: true, name: true } },
            deal: { select: { id: true, title: true } },
            project: { select: { id: true, name: true } },
            company: { select: { id: true, name: true } },
            contact: { select: { id: true, firstName: true, lastName: true } },
          },
        })
      : Promise.resolve([]),
    view === "list" ? prisma.task.count({ where }) : Promise.resolve(0),
    prisma.task.count({ where: { AND: [base, open, { dueAt: { lt: now } }] } }),
    prisma.task.count({ where: { AND: [base, open, { dueAt: { gte: dayStart, lte: dayEnd } }] } }),
    prisma.task.count({ where: { AND: [base, open, { dueAt: { gte: dayStart, lte: weekEnd } }] } }),
    prisma.task.count({ where: { AND: [base, { status: "DONE", completedAt: { gte: dayStart } }] } }),
    getLookups(),
  ]);
  const people = user.role === "ADMIN" ? users : users.filter((u) => user.teamIds?.includes(u.id) || u.id === user.id);

  return (
    <>
      <PageHeader
        title="Follow-ups & Tasks"
        description="Everything due, with reminders and recurring follow-ups"
        actions={<><TaskViewToggle /><NewTaskButton /></>}
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Overdue" value={number(overdue)} icon={AlarmClock} tone={overdue ? "danger" : "navy"} href="/tasks?due=overdue" hint={overdue ? "Needs attention first" : "All caught up"} />
        <KpiCard label="Due today" value={number(today)} icon={CalendarCheck} tone="accent" href="/tasks?due=today" />
        <KpiCard label="Due this week" value={number(week)} icon={CalendarRange} href="/tasks?due=week" />
        <KpiCard label="Completed today" value={number(doneToday)} icon={CheckCircle2} tone="success" href="/tasks?due=done" />
      </div>

      {view === "calendar" ? (
        <div className="mt-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {user.role !== "SALES_EXECUTIVE" && <FilterSelect param="assignee" label="Assignee" options={[{ value: "me", label: "Only me" }]} />}
          </div>
          <TaskCalendar mine={sp.assignee === "me" || user.role === "SALES_EXECUTIVE"} />
        </div>
      ) : (
        <>
          <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
            <SearchInput placeholder="Search tasks or related records…" />
            <FilterSelect
              param="due"
              label="Due"
              options={[
                { value: "overdue", label: "Overdue" },
                { value: "today", label: "Due today" },
                { value: "week", label: "This week" },
                { value: "upcoming", label: "Upcoming" },
                { value: "done", label: "Completed" },
                { value: "all", label: "Everything" },
              ]}
            />
            <FilterSelect param="type" label="Type" options={Object.entries(TASK_TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
            <FilterSelect param="priority" label="Priority" options={["URGENT", "HIGH", "MEDIUM", "LOW"].map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))} />
            {user.role !== "SALES_EXECUTIVE" && (
              <FilterSelect param="assignee" label="Assignee" options={[{ value: "me", label: "Only me" }, ...people.filter((u) => u.id !== user.id).map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role]}` }))]} />
            )}
            <FilterSelect param="recurring" label="Recurring" options={[{ value: "1", label: "Recurring only" }]} />
          </div>
          <p className="mb-3 text-small text-text-muted">{due === "open" && !sp.due ? "Showing open tasks. " : ""}{number(total)} {total === 1 ? "task" : "tasks"}</p>
          <TaskList tasks={plain(rows)} grouped={due !== "done"} />
          {total > PAGE && (
            <Card className="mt-4"><CardContent className="p-0"><Pagination page={page} pageSize={PAGE} total={total} /></CardContent></Card>
          )}
        </>
      )}
    </>
  );
}
