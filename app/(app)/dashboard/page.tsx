import Link from "next/link";
import { UserPlus, BellRing, AlarmClock, Wallet, Trophy, Percent, FolderKanban, ListTodo, Flag, Receipt } from "lucide-react";
import { requirePage } from "@/lib/session";
import { resolveRange } from "@/lib/date-range";
import { projectDashboard, salesDashboard } from "@/lib/dashboard";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { AreaSeriesChart, DonutChart } from "@/components/charts/charts";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { ProjectStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { money, number, pct, relDay, fmtDate, cn, enumLabel } from "@/lib/utils";
import { STAGE_TONE_CLASSES, PROJECT_STATUS_LABELS } from "@/lib/constants";

export const metadata = { title: "Dashboard" };

type SP = Promise<Record<string, string | undefined>>;

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePage("dashboard");
  const sp = await searchParams;
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  })();
  const firstName = user.name.split(" ")[0];

  if (user.role === "PROJECT_MANAGER") return <ProjectDashboard greeting={`${greeting}, ${firstName}`} />;

  const { from, to, label } = resolveRange(sp, "30d");
  const d = await salesDashboard(user, from, to);
  const usd = (v: number) => money(v, "USD", { compact: true });

  return (
    <>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={user.role === "SALES_EXECUTIVE" ? "Your leads, follow-ups and results." : user.role === "SALES_MANAGER" ? "How your team is doing." : "How the business is doing."}
        actions={<DateRangeFilter label={label} />}
      />

      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-6">
        <KpiCard label="Today's new leads" value={number(d.kpis.newToday)} icon={UserPlus} tone="accent" href="/today" hint={`${number(d.kpis.rangeLeads)} in ${label.toLowerCase()}`} />
        <KpiCard label="Follow-ups today" value={number(d.kpis.dueToday)} icon={BellRing} href="/tasks?due=today" hint="Due before midnight" />
        <KpiCard label="Overdue" value={number(d.kpis.overdue)} icon={AlarmClock} tone={d.kpis.overdue ? "danger" : "navy"} href="/tasks?due=overdue" hint="Follow-ups past due" />
        <KpiCard label="Pipeline value" value={usd(d.kpis.pipelineTotal)} icon={Wallet} href="/deals" hint={`${usd(d.kpis.pipelineWeighted)} weighted · ${d.kpis.openDeals} deals`} />
        <KpiCard label="Won this month" value={usd(d.kpis.wonMonthValue)} icon={Trophy} tone="success" hint={`${d.kpis.wonMonthCount} deals closed`} />
        <KpiCard label="Conversion rate" value={pct(d.kpis.conversion)} icon={Percent} hint={`Win rate ${pct(d.kpis.winRate, 0)} of closed`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>New leads</CardTitle>
              <CardDescription>{label} · leads created and how many are won</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <AreaSeriesChart data={d.trend} xKey="label" areas={[{ key: "leads", name: "New leads" }, { key: "won", name: "Won" }]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Leads by source</CardTitle>
              <CardDescription>{label}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-3">
            {d.bySource.length ? <DonutChart data={d.bySource} height={200} /> : <EmptyState title="No leads in this range" className="py-8" />}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Team leaderboard</CardTitle>
              <CardDescription>{label} · ranked by revenue won (USD)</CardDescription>
            </div>
            {user.role !== "SALES_EXECUTIVE" && (
              <Button asChild variant="secondary" size="sm"><Link href="/reports">Full report</Link></Button>
            )}
          </CardHeader>
          <CardContent className="px-0 pb-2 sm:px-0">
            <div className="overflow-x-auto">
              <table className="w-full text-ui">
                <thead>
                  <tr className="text-left text-label uppercase text-text-muted">
                    <th className="px-5 py-2 sm:px-6">#</th>
                    <th className="px-3 py-2">Executive</th>
                    <th className="px-3 py-2 text-right">Leads</th>
                    <th className="px-3 py-2 text-right">Activities</th>
                    <th className="px-3 py-2 text-right">Won</th>
                    <th className="px-5 py-2 text-right sm:px-6">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {d.leaderboard.map((r, i) => (
                    <tr key={r.id} className={cn("border-t border-line-subtle", r.id === user.id && "bg-accent-soft/50")}>
                      <td className="px-5 py-3 sm:px-6">
                        <span className={cn("num grid h-6 w-6 place-items-center rounded-full text-xs font-bold", i === 0 ? "bg-accent text-accent-foreground" : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-text-muted")}>{i + 1}</span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.name} size="sm" />
                          <span className="font-medium text-heading">{r.name}</span>
                        </div>
                      </td>
                      <td className="num px-3 py-3 text-right">{number(r.leads)}</td>
                      <td className="num px-3 py-3 text-right">{number(r.activities)}</td>
                      <td className="num px-3 py-3 text-right">{number(r.won)}</td>
                      <td className="num px-5 py-3 text-right font-semibold text-heading sm:px-6">{money(r.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Open pipeline</CardTitle>
              <CardDescription>Deal value by stage (USD)</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 pt-4">
            {d.pipelineByStage.length === 0 && <EmptyState title="No open deals" className="py-6" />}
            {d.pipelineByStage.map((s) => {
              const max = Math.max(...d.pipelineByStage.map((x) => x.value), 1);
              return (
                <div key={s.stage}>
                  <div className="mb-1 flex items-center justify-between text-ui">
                    <span className="flex items-center gap-2 text-text">
                      <span className={cn("h-2 w-2 rounded-full", STAGE_TONE_CLASSES[s.tone].dot)} />
                      {s.stage} <span className="num text-small text-text-muted">({s.count})</span>
                    </span>
                    <span className="num font-semibold text-heading">{money(s.value, "USD", { compact: true })}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${(s.value / max) * 100}%`, background: STAGE_TONE_CLASSES[s.tone].bar }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Follow-ups due</CardTitle>
              <CardDescription>Today and overdue</CardDescription>
            </div>
            <Button asChild variant="secondary" size="sm"><Link href="/tasks">All tasks</Link></Button>
          </CardHeader>
          <CardContent className="grid gap-1 pt-3">
            {d.todaysFollowUps.length === 0 && <EmptyState icon={BellRing} title="Nothing due" description="You're up to date on follow-ups." className="py-6" />}
            {d.todaysFollowUps.map((t) => {
              const overdue = t.dueAt < new Date(new Date().setHours(0, 0, 0, 0));
              return (
                <Link key={t.id} href={t.lead ? `/leads/${t.lead.id}` : `/tasks?task=${t.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-navy-50 dark:hover:bg-white/5">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", overdue ? "bg-danger" : "bg-accent")} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ui font-medium text-heading">{t.title}</p>
                    <p className="truncate text-small text-text-muted">{t.lead?.company ?? t.assignee?.name}</p>
                  </div>
                  <span className={cn("whitespace-nowrap text-small", overdue ? "font-semibold text-danger-text" : "text-text-muted")}>{overdue ? fmtDate(t.dueAt, "d MMM") : relDay(t.dueAt).replace("Today, ", "")}</span>
                </Link>
              );
            })}
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Latest calls, emails, meetings and stage changes</CardDescription>
            </div>
            <Button asChild variant="secondary" size="sm"><Link href="/activities">Activity log</Link></Button>
          </CardHeader>
          <CardContent className="pt-4">
            <ActivityFeed items={d.recent} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function ProjectDashboard({ greeting }: { greeting: string }) {
  const user = await requirePage("dashboard");
  const d = await projectDashboard(user);
  return (
    <>
      <PageHeader title={greeting} description="Delivery overview for your projects." />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active projects" value={number(d.activeCount)} icon={FolderKanban} tone="accent" href="/projects" hint={`${d.lateCount} past deadline`} />
        <KpiCard label="Tasks due today" value={number(d.tasksDue)} icon={ListTodo} href="/tasks?due=today" />
        <KpiCard label="Overdue tasks" value={number(d.tasksOverdue)} icon={AlarmClock} tone={d.tasksOverdue ? "danger" : "navy"} href="/tasks?due=overdue" />
        <KpiCard label="Unpaid invoices" value={number(d.unpaid)} icon={Receipt} href="/invoices" hint="On your projects" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Active projects</CardTitle>
              <CardDescription>Sorted by deadline</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4">
            {d.projects.length === 0 && <EmptyState icon={FolderKanban} title="No active projects" />}
            {d.projects.map((p) => {
              const total = p.tasks.length + p.milestones.length;
              const done = p.tasks.filter((t) => t.status === "DONE").length + p.milestones.filter((m) => m.completed).length;
              const progress = total ? (done / total) * 100 : 0;
              const late = p.deadline && p.deadline < new Date();
              return (
                <Link key={p.id} href={`/projects/${p.id}`} className="rounded-md border border-line-subtle p-4 hover:border-line-navy">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-heading">{p.name}</p>
                      <p className="text-small text-text-muted">{p.company?.name}</p>
                    </div>
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Progress value={progress} tone={progress >= 100 ? "success" : "navy"} />
                    <span className="num w-10 text-right text-small font-semibold text-heading">{Math.round(progress)}%</span>
                  </div>
                  <p className={cn("mt-2 text-small", late ? "font-semibold text-danger-text" : "text-text-muted")}>Deadline {fmtDate(p.deadline)}</p>
                </Link>
              );
            })}
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <Card>
            <CardHeader><CardTitle>Projects by status</CardTitle></CardHeader>
            <CardContent>
              <DonutChart data={d.byStatus.map((s) => ({ name: PROJECT_STATUS_LABELS[s.name as keyof typeof PROJECT_STATUS_LABELS] ?? enumLabel(s.name), value: s.value }))} height={180} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Milestones this week</CardTitle></CardHeader>
            <CardContent className="grid gap-2 pt-3">
              {d.milestones.length === 0 && <p className="text-ui text-text-muted">No milestones due in the next 7 days.</p>}
              {d.milestones.map((m) => (
                <Link key={m.id} href={`/projects/${m.project.id}`} className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-navy-50 dark:hover:bg-white/5">
                  <Flag className={cn("mt-0.5 h-4 w-4", m.dueDate && m.dueDate < new Date() ? "text-danger-text" : "text-text-muted")} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ui font-medium text-heading">{m.title}</p>
                    <p className="truncate text-small text-text-muted">{m.project.name}</p>
                  </div>
                  <span className="text-small text-text-muted">{fmtDate(m.dueDate, "d MMM")}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
        <CardContent><ActivityFeed items={d.recent} /></CardContent>
      </Card>
    </>
  );
}
