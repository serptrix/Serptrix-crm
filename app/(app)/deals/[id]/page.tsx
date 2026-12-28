import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, UserRound, Briefcase, CalendarDays, Target, Wallet, Scale, Percent, CalendarClock, FileText, FolderKanban, Receipt } from "lucide-react";
import { startOfDay } from "date-fns";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { dealScope } from "@/lib/scope";
import { canAccess } from "@/lib/rbac";
import { getLookups } from "@/lib/lookups";
import { getRates, toUsd } from "@/lib/currency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { KpiCard } from "@/components/shared/kpi-card";
import { MiniList } from "@/components/shared/mini-list";
import { StagePill } from "@/components/shared/stage-pill";
import { InvoiceStatusBadge, ProjectStatusBadge, ProposalStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { StageStepper } from "@/components/leads/lead-header-actions";
import { DealDetailActions } from "@/components/deals/deal-actions";
import { LogActivity } from "@/components/activities/log-activity";
import { Timeline } from "@/components/records/timeline";
import { TasksPanel } from "@/components/records/tasks-panel";
import { FilesPanel } from "@/components/records/files-panel";
import { contactName, fmtDate, money, toInputDate } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("deals");
  const d = await prisma.deal.findFirst({ where: { AND: [dealScope(user), { id: (await params).id }] }, select: { title: true } });
  return { title: d?.title ?? "Deal" };
}

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("deals");
  const { id } = await params;
  const row = await prisma.deal.findFirst({
    where: { AND: [dealScope(user), { id }] },
    include: {
      stage: true,
      service: { select: { name: true } },
      owner: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true } },
      company: { select: { id: true, name: true, contacts: { where: { deletedAt: null }, select: { id: true, firstName: true, lastName: true }, orderBy: { firstName: "asc" } } } },
      contact: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, jobTitle: true } },
      proposals: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      projects: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      invoices: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      activities: { orderBy: { occurredAt: "desc" }, take: 200, include: { user: { select: { name: true } } } },
      tasks: { where: { deletedAt: null }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], include: { assignee: { select: { name: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
    },
  });
  if (!row) notFound();
  const d = plain(row);
  const [{ stages }, rates] = await Promise.all([getLookups(), getRates()]);
  const r = user.role;
  const usd = toUsd(d.value, d.currency, rates);
  const closed = d.stage.isWon || d.stage.isLost;
  const late = !closed && d.expectedCloseDate && new Date(d.expectedCloseDate) < startOfDay(new Date());
  const hide = stages.filter((s) => s.tone === "NEW" || s.tone === "CONTACTED").map((s) => s.id);
  const canEdit = user.role !== "PROJECT_MANAGER";

  const info = [
    { icon: Building2, label: "Company", value: d.company && <Link href={`/companies/${d.company.id}`} className="text-link hover:underline">{d.company.name}</Link> },
    { icon: UserRound, label: "Contact", value: d.contact && <Link href={`/contacts/${d.contact.id}`} className="text-link hover:underline">{contactName(d.contact)}</Link> },
    { icon: Briefcase, label: "Service", value: d.service?.name },
    { icon: Target, label: "From lead", value: d.lead && canAccess(r, "leads") ? <Link href={`/leads/${d.lead.id}`} className="text-link hover:underline">{d.lead.name}</Link> : d.lead?.name },
    { icon: CalendarDays, label: "Created", value: fmtDate(d.createdAt) },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-small text-text-muted"><Link href="/deals" className="hover:underline">Deals</Link> / {d.title}</p>
          <h1 className="font-heading text-h3 text-heading md:text-h2">{d.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-ui text-text-muted">
            {d.company && <span className="font-medium text-text">{d.company.name}</span>}
            <StagePill name={d.stage.name} tone={d.stage.tone} />
            <span className="inline-flex items-center gap-1.5">{d.owner ? <><Avatar name={d.owner.name} size="xs" /> {d.owner.name}</> : "Unassigned"}</span>
          </div>
        </div>
        {canEdit && (
          <DealDetailActions
            won={d.stage.isWon}
            hasProject={d.projects.length > 0}
            deal={{
              id: d.id, title: d.title, value: d.value, currency: d.currency as "USD", probability: d.probability, expectedCloseDate: d.expectedCloseDate ? toInputDate(d.expectedCloseDate) : "",
              stageId: d.stageId, serviceId: d.serviceId ?? "", companyId: d.companyId ?? "", contactId: d.contactId ?? "", ownerId: d.ownerId ?? "", notes: d.notes ?? "", lostReason: d.lostReason ?? "",
              companyName: d.company?.name ?? null, contacts: d.company?.contacts ?? [], leadId: d.leadId,
            }}
          />
        )}
      </div>

      {canEdit && (
        <div className="mb-6">
          <StageStepper endpoint={`/api/deals/${d.id}/stage`} stageId={d.stageId} stages={stages} hideStages={hide} />
          {d.stage.isLost && d.lostReason && (
            <p className="mt-2 rounded-md bg-gray-100 px-3 py-2 text-small text-gray-700 dark:bg-white/10 dark:text-text-muted">Lost: <b>{d.lostReason}</b>{d.lostNote ? ` · ${d.lostNote}` : ""}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Deal value" value={money(d.value, d.currency)} icon={Wallet} hint={d.currency !== "USD" ? `≈ ${money(usd, "USD")}` : undefined} />
        <KpiCard label="Probability" value={`${d.probability}%`} icon={Percent} tone="accent" />
        <KpiCard label="Weighted value" value={d.stage.isLost ? "—" : money((usd * d.probability) / 100, "USD", { compact: true })} icon={Scale} hint="USD" />
        <KpiCard
          label={d.stage.isWon ? "Won on" : "Expected close"}
          value={d.stage.isWon ? fmtDate(d.wonAt) : fmtDate(d.expectedCloseDate)}
          icon={CalendarClock}
          tone={late ? "danger" : d.stage.isWon ? "success" : "navy"}
          hint={late ? "Past expected close, re-date or close it" : undefined}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="pt-4">
              <dl className="grid gap-3">
                {info.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                    <dt className="w-20 shrink-0 text-small text-text-muted">{label}</dt>
                    <dd className="min-w-0 break-words text-ui text-text">{value || <span className="text-text-muted">—</span>}</dd>
                  </div>
                ))}
              </dl>
              {d.notes && (
                <div className="mt-4 border-t border-line-subtle pt-4">
                  <p className="text-label uppercase text-text-muted">Notes</p>
                  <p className="mt-1 whitespace-pre-line text-ui text-text">{d.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
          {d.contact && (
            <Card>
              <CardHeader><CardTitle>Decision maker</CardTitle></CardHeader>
              <CardContent className="grid gap-2 pt-4 text-ui">
                <Link href={`/contacts/${d.contact.id}`} className="flex items-center gap-3">
                  <Avatar name={contactName(d.contact)} size="md" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-heading">{contactName(d.contact)}</span>
                    <span className="block truncate text-small text-text-muted">{d.contact.jobTitle ?? "Contact"}</span>
                  </span>
                </Link>
                {d.contact.email && <a href={`mailto:${d.contact.email}`} className="truncate text-link hover:underline">{d.contact.email}</a>}
                {d.contact.phone && <a href={`tel:${d.contact.phone}`} className="num text-link hover:underline">{d.contact.phone}</a>}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-6">
          {canEdit && (
            <Card>
              <CardHeader><CardTitle>Log activity</CardTitle></CardHeader>
              <CardContent className="pt-4"><LogActivity links={{ dealId: d.id }} /></CardContent>
            </Card>
          )}
          <Card>
            <CardContent>
              <Tabs defaultValue="timeline">
                <TabsList className="mb-5">
                  <TabsTrigger value="timeline">Timeline <span className="num text-text-muted">{d.activities.length}</span></TabsTrigger>
                  <TabsTrigger value="tasks">Follow-ups</TabsTrigger>
                  {canAccess(r, "proposals") && <TabsTrigger value="proposals">Proposals <span className="num text-text-muted">{d.proposals.length}</span></TabsTrigger>}
                  {canAccess(r, "projects") && <TabsTrigger value="projects">Projects <span className="num text-text-muted">{d.projects.length}</span></TabsTrigger>}
                  {canAccess(r, "invoices") && <TabsTrigger value="invoices">Invoices <span className="num text-text-muted">{d.invoices.length}</span></TabsTrigger>}
                  <TabsTrigger value="files">Files <span className="num text-text-muted">{d.attachments.length}</span></TabsTrigger>
                </TabsList>
                <TabsContent value="timeline"><Timeline items={d.activities} /></TabsContent>
                <TabsContent value="tasks"><TasksPanel tasks={d.tasks} links={{ dealId: d.id }} defaultTitle={`Follow up: ${d.title}`} /></TabsContent>
                <TabsContent value="proposals">
                  <MiniList icon={FileText} empty="No proposals yet" items={d.proposals.map((p) => ({ id: p.id, href: `/proposals/${p.id}`, title: `${p.number} · ${p.title}`, meta: `Issued ${fmtDate(p.issueDate)}`, badge: <ProposalStatusBadge status={p.status} />, right: money(p.total, p.currency) }))} />
                </TabsContent>
                <TabsContent value="projects">
                  <MiniList icon={FolderKanban} empty={d.stage.isWon ? "No project yet. Start one from the header." : "Projects start once the deal is won."} items={d.projects.map((p) => ({ id: p.id, href: `/projects/${p.id}`, title: p.name, meta: `Deadline ${fmtDate(p.deadline)}`, badge: <ProjectStatusBadge status={p.status} /> }))} />
                </TabsContent>
                <TabsContent value="invoices">
                  <MiniList icon={Receipt} empty="No invoices yet" items={d.invoices.map((i) => ({ id: i.id, href: `/invoices/${i.id}`, title: i.number, meta: `Due ${fmtDate(i.dueDate)}`, badge: <InvoiceStatusBadge status={invoiceDisplayStatus(i)} />, right: money(i.total, i.currency) }))} />
                </TabsContent>
                <TabsContent value="files"><FilesPanel files={d.attachments} links={{ dealId: d.id }} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
