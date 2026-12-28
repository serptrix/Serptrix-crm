import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone, MessageCircle, MapPin, Globe2, Briefcase, Wallet, CalendarDays, Building2, UserRound, Handshake } from "lucide-react";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { leadScope } from "@/lib/scope";
import { getLookups } from "@/lib/lookups";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StagePill } from "@/components/shared/stage-pill";
import { PriorityBadge } from "@/components/shared/badges";
import { LeadHeaderActions, StageStepper } from "@/components/leads/lead-header-actions";
import { LogActivity } from "@/components/activities/log-activity";
import { Timeline } from "@/components/records/timeline";
import { FilesPanel } from "@/components/records/files-panel";
import { TasksPanel } from "@/components/records/tasks-panel";
import { fmtDate, fmtDateTime, money, contactName } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("leads");
  const lead = await prisma.lead.findFirst({ where: { AND: [leadScope(user), { id: (await params).id }] }, select: { name: true } });
  return { title: lead?.name ?? "Lead" };
}

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("leads");
  const { id } = await params;
  const row = await prisma.lead.findFirst({
    where: { AND: [leadScope(user), { id }] },
    include: {
      stage: true,
      source: true,
      service: true,
      owner: { select: { id: true, name: true, email: true } },
      clientCompany: { select: { id: true, name: true } },
      contact: { select: { id: true, firstName: true, lastName: true } },
      deals: { where: { deletedAt: null }, select: { id: true, title: true, value: true, currency: true, stage: { select: { name: true, tone: true } } } },
      activities: { orderBy: { occurredAt: "desc" }, include: { user: { select: { name: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
      tasks: { where: { deletedAt: null }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], include: { assignee: { select: { name: true } } } },
    },
  });
  if (!row) notFound();
  const lead = plain(row);
  const { stages } = await getLookups();
  const openTasks = lead.tasks.filter((t) => t.status !== "DONE").length;

  const info = [
    { icon: Mail, label: "Email", value: lead.email && <a href={`mailto:${lead.email}`} className="text-link hover:underline">{lead.email}</a> },
    { icon: Phone, label: "Phone", value: lead.phone && <a href={`tel:${lead.phone}`} className="num text-link hover:underline">{lead.phone}</a> },
    { icon: MessageCircle, label: "WhatsApp", value: lead.whatsapp && <a href={`https://wa.me/${lead.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="num text-link hover:underline">{lead.whatsapp}</a> },
    { icon: MapPin, label: "Location", value: [lead.city, lead.country].filter(Boolean).join(", ") },
    { icon: Globe2, label: "Source", value: lead.source?.name },
    { icon: Briefcase, label: "Service", value: lead.service?.name },
    { icon: Wallet, label: "Budget", value: lead.budget ? <span className="num font-semibold text-heading">{money(lead.budget, lead.budgetCurrency)}</span> : null },
    { icon: CalendarDays, label: "Created", value: fmtDateTime(lead.createdAt) },
  ];

  return (
    <>
      <div className="mb-6">
        <p className="mb-1 text-small text-text-muted"><Link href="/leads" className="hover:underline">Leads</Link> / {lead.name}</p>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <h1 className="font-heading text-h3 text-heading md:text-h2">{lead.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-ui text-text-muted">
              {lead.company && <span className="font-medium text-text">{lead.company}</span>}
              <StagePill name={lead.stage.name} tone={lead.stage.tone} />
              <PriorityBadge priority={lead.priority} />
              <span className="inline-flex items-center gap-1.5">
                {lead.owner ? <><Avatar name={lead.owner.name} size="xs" /> {lead.owner.name}</> : "Unassigned"}
              </span>
            </div>
          </div>
          <LeadHeaderActions
            dealId={lead.deals[0]?.id}
            lead={{
              id: lead.id, name: lead.name, company: lead.company, email: lead.email, phone: lead.phone, whatsapp: lead.whatsapp, country: lead.country, city: lead.city,
              sourceId: lead.sourceId, serviceId: lead.serviceId, budget: lead.budget, budgetCurrency: lead.budgetCurrency as "USD", priority: lead.priority,
              stageId: lead.stageId, ownerId: lead.ownerId, tags: lead.tags, notes: lead.notes, lostReason: lead.lostReason, lostNote: lead.lostNote,
              convertedAt: lead.convertedAt, serviceName: lead.service?.name,
            }}
          />
        </div>
      </div>

      <div className="mb-6">
        <StageStepper endpoint={`/api/leads/${lead.id}/stage`} stageId={lead.stageId} stages={stages} />
        {lead.stage.isLost && lead.lostReason && (
          <p className="mt-2 rounded-md bg-gray-100 px-3 py-2 text-small text-gray-700 dark:bg-white/10 dark:text-text-muted">
            Lost: <b>{lead.lostReason}</b>{lead.lostNote ? ` · ${lead.lostNote}` : ""}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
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
              {lead.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line-subtle pt-4">
                  {lead.tags.map((t) => (
                    <Link key={t} href={`/leads?tag=${t}`} className="rounded-sm bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-700 hover:bg-navy-100 dark:bg-white/10 dark:text-navy-200">#{t}</Link>
                  ))}
                </div>
              )}
              {lead.notes && (
                <div className="mt-4 border-t border-line-subtle pt-4">
                  <p className="text-label uppercase text-text-muted">Notes</p>
                  <p className="mt-1 whitespace-pre-line text-ui text-text">{lead.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
          {(lead.clientCompany || lead.deals.length > 0) && (
            <Card>
              <CardHeader><CardTitle>Client</CardTitle></CardHeader>
              <CardContent className="grid gap-3 pt-4 text-ui">
                {lead.clientCompany && (
                  <Link href={`/companies/${lead.clientCompany.id}`} className="flex items-center gap-2 text-link hover:underline"><Building2 className="h-4 w-4" />{lead.clientCompany.name}</Link>
                )}
                {lead.contact && (
                  <Link href={`/contacts/${lead.contact.id}`} className="flex items-center gap-2 text-link hover:underline"><UserRound className="h-4 w-4" />{contactName(lead.contact)}</Link>
                )}
                {lead.deals.map((d) => (
                  <Link key={d.id} href={`/deals/${d.id}`} className="flex items-center justify-between gap-2 rounded-md border border-line-subtle px-3 py-2 hover:border-line-navy">
                    <span className="flex min-w-0 items-center gap-2"><Handshake className="h-4 w-4 shrink-0 text-text-muted" /><span className="truncate font-medium text-heading">{d.title}</span></span>
                    <span className="num shrink-0 font-semibold">{money(d.value, d.currency, { compact: true })}</span>
                  </Link>
                ))}
                {lead.convertedAt && <p className="text-small text-text-muted">Converted {fmtDate(lead.convertedAt)}</p>}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Log activity</CardTitle></CardHeader>
            <CardContent className="pt-4"><LogActivity links={{ leadId: lead.id }} /></CardContent>
          </Card>
          <Card>
            <CardContent>
              <Tabs defaultValue="timeline">
                <TabsList className="mb-5">
                  <TabsTrigger value="timeline">Timeline <span className="num text-text-muted">{lead.activities.length}</span></TabsTrigger>
                  <TabsTrigger value="followups">Follow-ups {openTasks > 0 && <span className="num rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground">{openTasks}</span>}</TabsTrigger>
                  <TabsTrigger value="files">Files <span className="num text-text-muted">{lead.attachments.length}</span></TabsTrigger>
                </TabsList>
                <TabsContent value="timeline"><Timeline items={lead.activities} /></TabsContent>
                <TabsContent value="followups"><TasksPanel tasks={lead.tasks} links={{ leadId: lead.id }} defaultTitle={`Follow up with ${lead.name}`} /></TabsContent>
                <TabsContent value="files"><FilesPanel files={lead.attachments} links={{ leadId: lead.id }} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
