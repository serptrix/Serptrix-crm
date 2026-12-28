import Link from "next/link";
import { Activity as ActivityIcon2, Mail, MessageCircle, Phone, Users } from "lucide-react";
import { startOfDay, endOfDay, format } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activityWhere, LOGGED_TYPES } from "@/lib/activity-filters";
import { activityScope } from "@/lib/scope";
import { canDo } from "@/lib/rbac";
import { getLookups } from "@/lib/lookups";
import { ACTIVITY_OUTCOMES, ACTIVITY_TYPE_LABELS, ROLE_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TD, TH, TR } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { KpiCard } from "@/components/shared/kpi-card";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ActivityIcon } from "@/components/shared/activity-icon";
import { LogActivityButton } from "@/components/activities/log-activity-button";
import { ExportButton } from "@/components/activities/export-button";
import { contactName, number } from "@/lib/utils";

export const metadata = { title: "Activities" };
const PAGE = 50;

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("activities");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { where, from, to, label } = activityWhere(user, sp);
  const { users } = await getLookups();

  const team = users.filter((u) => ["SALES_EXECUTIVE", "SALES_MANAGER"].includes(u.role) && (user.teamIds === null || user.teamIds.includes(u.id)));
  const showTargets = user.role !== "PROJECT_MANAGER" && team.length > 0;
  const now = new Date();

  const [rows, total, byType, todayCounts, targets] = await Promise.all([
    prisma.activity.findMany({
      where,
      orderBy: { occurredAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        user: { select: { name: true } },
        lead: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true } },
        company: { select: { id: true, name: true } },
        contact: { select: { id: true, firstName: true, lastName: true } },
        project: { select: { id: true, name: true } },
      },
    }),
    prisma.activity.count({ where }),
    prisma.activity.groupBy({ by: ["type"], where, _count: true }),
    showTargets
      ? prisma.activity.groupBy({
          by: ["userId", "type"],
          where: { AND: [activityScope(user), { occurredAt: { gte: startOfDay(now), lte: endOfDay(now) } }, { type: { in: [...LOGGED_TYPES].filter((t) => t !== "NOTE") } }] },
          _count: true,
        })
      : Promise.resolve([]),
    showTargets
      ? prisma.user.findMany({ where: { id: { in: team.map((u) => u.id) } }, select: { id: true, name: true, role: true, dailyCallTarget: true, dailyActivityTarget: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
  ]);
  const count = (t: string) => byType.find((b) => b.type === t)?._count ?? 0;
  const people = users.filter((u) => user.teamIds === null || user.teamIds.includes(u.id));

  const targetRows = targets.map((u) => {
    const mine = todayCounts.filter((c) => c.userId === u.id);
    const calls = mine.find((c) => c.type === "CALL")?._count ?? 0;
    const acts = mine.reduce((a, c) => a + c._count, 0);
    return { ...u, calls, acts };
  });

  return (
    <>
      <PageHeader
        title="Activities"
        description={`Calls, emails, WhatsApp and meetings · ${label}`}
        actions={
          <>
            <DateRangeFilter label={label} fallback="7d" />
            {canDo(user.role, "export") && <ExportButton endpoint="/api/activities/export" />}
            <LogActivityButton />
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Calls" value={number(count("CALL"))} icon={Phone} href="/activities?type=CALL" hint={label} />
        <KpiCard label="Emails" value={number(count("EMAIL"))} icon={Mail} href="/activities?type=EMAIL" hint={label} />
        <KpiCard label="WhatsApp" value={number(count("WHATSAPP"))} icon={MessageCircle} tone="success" href="/activities?type=WHATSAPP" hint={label} />
        <KpiCard label="Meetings" value={number(count("MEETING"))} icon={Users} tone="accent" href="/activities?type=MEETING" hint={label} />
      </div>

      {showTargets && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Daily targets · today</CardTitle>
            {canDo(user.role, "editTargets") && <Link href="/team" className="text-small font-semibold text-link hover:underline">Edit targets</Link>}
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 pt-4 md:grid-cols-2">
            {targetRows.map((u) => {
              const callPct = u.dailyCallTarget ? Math.min(100, (u.calls / u.dailyCallTarget) * 100) : 0;
              const actPct = u.dailyActivityTarget ? Math.min(100, (u.acts / u.dailyActivityTarget) * 100) : 0;
              return (
                <div key={u.id} className="flex items-center gap-3">
                  <Avatar name={u.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <Link href={`/activities?user=${u.id}&range=today`} className="truncate text-ui font-semibold text-heading hover:underline">{u.name}</Link>
                      <span className="text-xs text-text-muted">{ROLE_LABELS[u.role]}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-3">
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-text-muted"><span>Calls</span><span className="num font-semibold text-heading">{u.calls}/{u.dailyCallTarget}</span></div>
                        <Progress value={callPct} tone={callPct >= 100 ? "success" : "navy"} />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-text-muted"><span>All activity</span><span className="num font-semibold text-heading">{u.acts}/{u.dailyActivityTarget}</span></div>
                        <Progress value={actPct} tone={actPct >= 100 ? "success" : "accent"} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search subject, notes, lead…" />
        <FilterSelect param="type" label="Type" options={[...LOGGED_TYPES, "STAGE_CHANGE", "FILE", "SYSTEM"].map((t) => ({ value: t, label: ACTIVITY_TYPE_LABELS[t as keyof typeof ACTIVITY_TYPE_LABELS] }))} />
        <FilterSelect param="outcome" label="Outcome" options={ACTIVITY_OUTCOMES.map((o) => ({ value: o, label: o }))} />
        {user.role !== "SALES_EXECUTIVE" && <FilterSelect param="user" label="Logged by" options={people.map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role]}` }))} />}
        <FilterSelect param="system" label="System events" options={[{ value: "1", label: "Include system events" }]} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={ActivityIcon2} title="No activities in this period" description="Logged calls, emails, WhatsApp messages and meetings appear here." action={<LogActivityButton />} />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH className="w-[120px]">When</TH>
                <TH>Activity</TH>
                <TH className="hidden md:table-cell">Related to</TH>
                <TH className="hidden lg:table-cell">Outcome</TH>
                <TH className="hidden xl:table-cell">Next step</TH>
                <TH className="hidden sm:table-cell">By</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const rel = a.lead
                  ? { href: `/leads/${a.lead.id}`, label: a.lead.name }
                  : a.deal
                    ? { href: `/deals/${a.deal.id}`, label: a.deal.title }
                    : a.project
                      ? { href: `/projects/${a.project.id}`, label: a.project.name }
                      : a.company
                        ? { href: `/companies/${a.company.id}`, label: a.company.name }
                        : a.contact
                          ? { href: `/contacts/${a.contact.id}`, label: contactName(a.contact) }
                          : null;
                return (
                  <TR key={a.id}>
                    <TD className="num whitespace-nowrap align-top text-small">
                      <span className="block font-semibold text-heading">{format(a.occurredAt, "d MMM")}</span>
                      <span className="text-text-muted">{format(a.occurredAt, "HH:mm")}{a.durationMin ? ` · ${a.durationMin}m` : ""}</span>
                    </TD>
                    <TD className="max-w-[420px] align-top">
                      <div className="flex items-start gap-2.5">
                        <ActivityIcon type={a.type} className="mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-heading">{a.subject}</p>
                          <p className="text-xs text-text-muted">{ACTIVITY_TYPE_LABELS[a.type]}</p>
                          {a.body && <p className="mt-0.5 line-clamp-2 text-small text-text">{a.body}</p>}
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden max-w-[220px] align-top md:table-cell">{rel ? <Link href={rel.href} className="block truncate text-link hover:underline">{rel.label}</Link> : <span className="text-text-muted">—</span>}</TD>
                    <TD className="hidden whitespace-nowrap align-top lg:table-cell">{a.outcome ?? <span className="text-text-muted">—</span>}</TD>
                    <TD className="hidden max-w-[220px] align-top text-small xl:table-cell">{a.nextStep ?? <span className="text-text-muted">—</span>}</TD>
                    <TD className="hidden whitespace-nowrap align-top sm:table-cell">{a.user ? <span className="flex items-center gap-2"><Avatar name={a.user.name} size="xs" />{a.user.name}</span> : "System"}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} />
      </Card>
      <p className="mt-3 text-small text-text-muted">{number(total)} activities between {format(from, "d MMM")} and {format(to, "d MMM yyyy")}.</p>
    </>
  );
}
