import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarDays, Handshake, Receipt, UserRound, Wallet, Gauge, Flag, ListChecks, CalendarClock } from "lucide-react";
import { startOfDay } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { projectScope } from "@/lib/scope";
import { canAccess, canWrite } from "@/lib/rbac";
import { projectProgress } from "@/lib/projects-server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { MiniList } from "@/components/shared/mini-list";
import { ProjectStatusBadge, InvoiceStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { ProjectDetailActions } from "@/components/projects/project-actions";
import { MilestonesPanel } from "@/components/projects/milestones-panel";
import { LogActivity } from "@/components/activities/log-activity";
import { Timeline } from "@/components/records/timeline";
import { TasksPanel } from "@/components/records/tasks-panel";
import { FilesPanel } from "@/components/records/files-panel";
import { fmtDate, money, toInputDate } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("projects");
  const p = await prisma.project.findFirst({ where: { AND: [projectScope(user), { id: (await params).id }] }, select: { name: true } });
  return { title: p?.name ?? "Project" };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("projects");
  const { id } = await params;
  const row = await prisma.project.findFirst({
    where: { AND: [projectScope(user), { id }] },
    include: {
      company: { select: { id: true, name: true } },
      deal: { select: { id: true, title: true, value: true, currency: true } },
      manager: { select: { id: true, name: true } },
      milestones: { orderBy: [{ order: "asc" }, { dueDate: "asc" }], include: { tasks: { where: { deletedAt: null }, select: { status: true } } } },
      tasks: { where: { deletedAt: null }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], include: { assignee: { select: { name: true } } } },
      invoices: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      activities: { orderBy: { occurredAt: "desc" }, take: 200, include: { user: { select: { name: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
    },
  });
  if (!row) notFound();
  const p = plain(row);
  const progress = projectProgress(p.milestones, p.tasks);
  const open = !["COMPLETED", "CANCELLED"].includes(p.status);
  const late = open && p.deadline && new Date(p.deadline) < startOfDay(new Date());
  const daysLeft = p.deadline ? Math.ceil((new Date(p.deadline).getTime() - startOfDay(new Date()).getTime()) / 864e5) : null;
  const invoiced = p.invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED").reduce((a, i) => a + i.total, 0);
  const paid = p.invoices.reduce((a, i) => a + i.amountPaid, 0);
  const openTasks = p.tasks.filter((t) => t.status !== "DONE").length;
  const r = user.role;
  const write = canWrite(r, "projects");

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-small text-text-muted"><Link href="/projects" className="hover:underline">Projects</Link> / {p.name}</p>
          <h1 className="font-heading text-h3 text-heading md:text-h2">{p.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-ui text-text-muted">
            {p.company && <Link href={`/companies/${p.company.id}`} className="font-medium text-text hover:underline">{p.company.name}</Link>}
            <ProjectStatusBadge status={p.status} />
            <span>Manager: {p.manager?.name ?? "unassigned"}</span>
          </div>
        </div>
        <ProjectDetailActions
          project={{
            id: p.id, name: p.name, description: p.description, status: p.status, startDate: toInputDate(p.startDate), deadline: toInputDate(p.deadline),
            budget: p.budget, currency: p.currency as "USD", companyId: p.companyId, companyName: p.company?.name, managerId: p.managerId, dealId: p.dealId,
          }}
        />
      </div>

      <Card className="mb-6">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-baseline gap-2">
            <span className="num font-numeric text-kpi font-extrabold text-heading">{progress}%</span>
            <span className="text-small text-text-muted">complete</span>
          </div>
          <Progress value={progress} className="h-3 flex-1" tone={progress === 100 ? "success" : late ? "warning" : "navy"} />
          <span className="text-small text-text-muted">{p.milestones.filter((m) => m.completed).length}/{p.milestones.length} milestones · {p.tasks.length - openTasks}/{p.tasks.length} tasks</span>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Deadline" value={p.deadline ? fmtDate(p.deadline) : "—"} icon={CalendarClock} tone={late ? "danger" : "navy"} hint={daysLeft === null ? "No deadline set" : late ? `${Math.abs(daysLeft)} days overdue` : open ? `${daysLeft} days left` : undefined} />
        <KpiCard label="Budget" value={p.budget ? money(p.budget, p.currency) : "—"} icon={Wallet} hint={p.deal ? `Deal value ${money(p.deal.value, p.deal.currency)}` : undefined} />
        <KpiCard label="Invoiced" value={money(invoiced, p.currency, { compact: true })} icon={Receipt} tone="accent" hint={`${money(paid, p.currency, { compact: true })} received`} />
        <KpiCard label="Open tasks" value={String(openTasks)} icon={ListChecks} hint={`${p.tasks.filter((t) => t.status !== "DONE" && new Date(t.dueAt) < new Date()).length} overdue`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Flag className="h-4 w-4" /> Milestones</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <MilestonesPanel
                projectId={p.id}
                milestones={p.milestones.map((m) => ({ id: m.id, title: m.title, dueDate: m.dueDate, completed: m.completed, completedAt: m.completedAt, taskCount: m.tasks.length, doneCount: m.tasks.filter((t) => t.status === "DONE").length }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <Tabs defaultValue="tasks">
                <TabsList className="mb-5">
                  <TabsTrigger value="tasks">Tasks {openTasks > 0 && <span className="num rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground">{openTasks}</span>}</TabsTrigger>
                  <TabsTrigger value="timeline">Timeline <span className="num text-text-muted">{p.activities.length}</span></TabsTrigger>
                  <TabsTrigger value="files">Files <span className="num text-text-muted">{p.attachments.length}</span></TabsTrigger>
                </TabsList>
                <TabsContent value="tasks"><TasksPanel tasks={p.tasks} links={{ projectId: p.id }} kind="projects" defaultTitle="" addLabel="Add task" /></TabsContent>
                <TabsContent value="timeline"><Timeline items={p.activities} /></TabsContent>
                <TabsContent value="files"><FilesPanel files={p.attachments} links={{ projectId: p.id }} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="grid gap-3 pt-4 text-ui">
              {[
                [Building2, "Client", p.company ? <Link href={`/companies/${p.company.id}`} className="text-link hover:underline">{p.company.name}</Link> : null],
                [Handshake, "Deal", p.deal ? (canAccess(r, "deals") ? <Link href={`/deals/${p.deal.id}`} className="text-link hover:underline">{p.deal.title}</Link> : p.deal.title) : null],
                [UserRound, "Manager", p.manager?.name],
                [CalendarDays, "Start", fmtDate(p.startDate)],
                [Gauge, "Status", <ProjectStatusBadge key="s" status={p.status} />],
              ].map(([Icon, label, value]) => {
                const I = Icon as typeof Building2;
                return (
                  <div key={label as string} className="flex items-start gap-3">
                    <I className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                    <span className="w-20 shrink-0 text-small text-text-muted">{label as string}</span>
                    <span className="min-w-0 break-words">{(value as React.ReactNode) || <span className="text-text-muted">—</span>}</span>
                  </div>
                );
              })}
              {p.description && <p className="mt-2 whitespace-pre-line border-t border-line-subtle pt-3">{p.description}</p>}
            </CardContent>
          </Card>
          {canAccess(r, "invoices") && (
            <Card>
              <CardHeader>
                <CardTitle>Invoices</CardTitle>
                {canWrite(r, "invoices") && <Link href={`/invoices/new?projectId=${p.id}`} className="text-small font-semibold text-link hover:underline">New invoice</Link>}
              </CardHeader>
              <CardContent className="pt-4">
                <MiniList icon={Receipt} empty="No invoices yet" items={p.invoices.map((i) => ({ id: i.id, href: `/invoices/${i.id}`, title: i.number, meta: `Due ${fmtDate(i.dueDate)}`, badge: <InvoiceStatusBadge status={invoiceDisplayStatus(i)} />, right: money(i.total, i.currency) }))} />
              </CardContent>
            </Card>
          )}
          {write && (
            <Card>
              <CardHeader><CardTitle>Log update</CardTitle></CardHeader>
              <CardContent className="pt-4"><LogActivity links={{ projectId: p.id }} initialType="NOTE" /></CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
