import Link from "next/link";
import { FolderKanban, PlayCircle, AlarmClock, CalendarRange, CheckCircle2 } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { endOfMonth, startOfDay } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { projectScope } from "@/lib/scope";
import { projectProgress } from "@/lib/projects-server";
import { getLookups } from "@/lib/lookups";
import { PROJECT_STATUS_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectStatusBadge } from "@/components/shared/badges";
import { NewProjectButton } from "@/components/projects/project-actions";
import { cn, fmtDate, money, number } from "@/lib/utils";

export const metadata = { title: "Projects" };
const PAGE = 24;
const ACTIVE = ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD"] as const;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("projects");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const today = startOfDay(new Date());
  const scope = projectScope(user);
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const status = sp.status ?? "active";
  const where: Prisma.ProjectWhereInput = {
    AND: [
      scope,
      like ? { OR: [{ name: like }, { company: { name: like } }] } : {},
      status === "active" ? { status: { in: [...ACTIVE] } } : status === "overdue" ? { status: { in: [...ACTIVE] }, deadline: { lt: today } } : status === "all" ? {} : { status: status as never },
      sp.manager === "me" ? { managerId: user.id } : sp.manager ? { managerId: sp.manager } : {},
    ],
  };
  const [rows, total, active, overdue, dueMonth, done, { users }] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        company: { select: { id: true, name: true } },
        manager: { select: { name: true } },
        milestones: { select: { completed: true } },
        tasks: { where: { deletedAt: null }, select: { status: true } },
      },
    }),
    prisma.project.count({ where }),
    prisma.project.count({ where: { AND: [scope, { status: "IN_PROGRESS" }] } }),
    prisma.project.count({ where: { AND: [scope, { status: { in: [...ACTIVE] }, deadline: { lt: today } }] } }),
    prisma.project.count({ where: { AND: [scope, { status: { in: [...ACTIVE] }, deadline: { gte: today, lte: endOfMonth(today) } }] } }),
    prisma.project.count({ where: { AND: [scope, { status: "COMPLETED" }] } }),
    getLookups(),
  ]);
  const pms = users.filter((u) => u.role === "PROJECT_MANAGER" || u.role === "ADMIN");

  return (
    <>
      <PageHeader title="Projects" description="Delivery for won deals: milestones, tasks and deadlines" actions={<NewProjectButton />} />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="In progress" value={number(active)} icon={PlayCircle} href="/projects?status=IN_PROGRESS" />
        <KpiCard label="Past deadline" value={number(overdue)} icon={AlarmClock} tone={overdue ? "danger" : "navy"} href="/projects?status=overdue" />
        <KpiCard label="Due this month" value={number(dueMonth)} icon={CalendarRange} tone="accent" />
        <KpiCard label="Completed" value={number(done)} icon={CheckCircle2} tone="success" href="/projects?status=COMPLETED" />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search projects or clients…" />
        <FilterSelect
          param="status"
          label="Status"
          options={[{ value: "overdue", label: "Past deadline" }, ...Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => ({ value, label })), { value: "all", label: "All projects" }]}
        />
        <FilterSelect param="manager" label="Manager" options={[{ value: "me", label: "Managed by me" }, ...pms.filter((u) => u.id !== user.id).map((u) => ({ value: u.id, label: u.name }))]} />
        {!sp.status && <span className="text-small text-text-muted">Showing active projects</span>}
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState icon={FolderKanban} title="No projects here" description="Projects are started from won deals, or created directly." action={<NewProjectButton />} /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((p) => {
            const progress = projectProgress(p.milestones, p.tasks);
            const open = ACTIVE.includes(p.status as (typeof ACTIVE)[number]);
            const late = open && p.deadline && p.deadline < today;
            const doneMs = p.milestones.filter((m) => m.completed).length;
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="group flex flex-col rounded-lg border border-line-subtle bg-surface p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:shadow-focus focus-visible:outline-none">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-h4 text-heading group-hover:underline">{p.name}</p>
                    <p className="truncate text-small text-text-muted">{p.company?.name ?? "Internal"}</p>
                  </div>
                  <ProjectStatusBadge status={p.status} />
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-small">
                    <span className="text-text-muted">{p.milestones.length ? `${doneMs}/${p.milestones.length} milestones` : `${p.tasks.filter((t) => t.status === "DONE").length}/${p.tasks.length} tasks`}</span>
                    <span className="num font-semibold text-heading">{progress}%</span>
                  </div>
                  <Progress value={progress} tone={progress === 100 ? "success" : late ? "warning" : "navy"} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-small">
                  <span className="inline-flex items-center gap-1.5 text-text">{p.manager ? <><Avatar name={p.manager.name} size="xs" />{p.manager.name}</> : <span className="text-text-muted">No manager</span>}</span>
                  <span className={cn("num", late ? "font-semibold text-danger-text" : "text-text-muted")}>{p.deadline ? `${late ? "Overdue · " : "Due "}${fmtDate(p.deadline)}` : "No deadline"}</span>
                </div>
                {p.budget && <p className="num mt-1 text-right text-xs text-text-muted">Budget {money(p.budget.toNumber(), p.currency)}</p>}
              </Link>
            );
          })}
        </div>
      )}
      {total > PAGE && <Card className="mt-4"><Pagination page={page} pageSize={PAGE} total={total} /></Card>}
    </>
  );
}
