import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone, MessageCircle, Building2, Briefcase, Handshake, FileText } from "lucide-react";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { contactScope } from "@/lib/scope";
import { canAccess } from "@/lib/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MiniList } from "@/components/shared/mini-list";
import { StagePill } from "@/components/shared/stage-pill";
import { ProposalStatusBadge } from "@/components/shared/badges";
import { ContactDetailActions } from "@/components/clients/client-actions";
import { LogActivity } from "@/components/activities/log-activity";
import { Timeline } from "@/components/records/timeline";
import { TasksPanel } from "@/components/records/tasks-panel";
import { contactName, fmtDate, money } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("contacts");
  const c = await prisma.contact.findFirst({ where: { AND: [contactScope(user), { id: (await params).id }] }, select: { firstName: true, lastName: true } });
  return { title: c ? contactName(c) : "Contact" };
}

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("contacts");
  const { id } = await params;
  const row = await prisma.contact.findFirst({
    where: { AND: [contactScope(user), { id }] },
    include: {
      company: { select: { id: true, name: true } },
      owner: { select: { name: true } },
      deals: { where: { deletedAt: null }, include: { stage: true } },
      proposals: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      activities: { orderBy: { occurredAt: "desc" }, take: 200, include: { user: { select: { name: true } } } },
      tasks: { where: { deletedAt: null }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], include: { assignee: { select: { name: true } } } },
    },
  });
  if (!row) notFound();
  const c = plain(row);
  const name = contactName(c);
  const wa = (c.whatsapp ?? c.phone)?.replace(/\D/g, "");
  return (
    <>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={name} size="lg" />
          <div className="min-w-0">
            <p className="mb-1 text-small text-text-muted"><Link href="/contacts" className="hover:underline">Contacts</Link> / {name}</p>
            <h1 className="font-heading text-h3 text-heading md:text-h2">{name}</h1>
            <p className="text-ui text-text-muted">{[c.jobTitle, c.company?.name].filter(Boolean).join(" at ")}</p>
          </div>
        </div>
        <ContactDetailActions contact={{ id: c.id, firstName: c.firstName, lastName: c.lastName ?? "", email: c.email ?? "", phone: c.phone ?? "", whatsapp: c.whatsapp ?? "", jobTitle: c.jobTitle ?? "", companyId: c.companyId ?? "", companyName: c.company?.name, notes: c.notes ?? "" }} />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="content-start self-start">
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="grid gap-3 pt-4 text-ui">
            <p className="flex items-center gap-3"><Mail className="h-4 w-4 text-text-muted" />{c.email ? <a className="text-link hover:underline" href={`mailto:${c.email}`}>{c.email}</a> : "—"}</p>
            <p className="flex items-center gap-3"><Phone className="h-4 w-4 text-text-muted" />{c.phone ? <a className="num text-link hover:underline" href={`tel:${c.phone}`}>{c.phone}</a> : "—"}</p>
            <p className="flex items-center gap-3"><MessageCircle className="h-4 w-4 text-text-muted" />{wa ? <a className="num text-link hover:underline" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{c.whatsapp ?? c.phone}</a> : "—"}</p>
            <p className="flex items-center gap-3"><Building2 className="h-4 w-4 text-text-muted" />{c.company ? <Link className="text-link hover:underline" href={`/companies/${c.company.id}`}>{c.company.name}</Link> : "—"}</p>
            <p className="flex items-center gap-3"><Briefcase className="h-4 w-4 text-text-muted" />{c.jobTitle ?? "—"}</p>
            {c.notes && <p className="whitespace-pre-line border-t border-line-subtle pt-3">{c.notes}</p>}
            <p className="text-small text-text-muted">Added {fmtDate(c.createdAt)}{c.owner ? ` · owner ${c.owner.name}` : ""}</p>
          </CardContent>
        </Card>
        <div className="grid min-w-0 content-start gap-6">
          <Card>
            <CardContent>
              <Tabs defaultValue="history">
                <TabsList className="mb-5">
                  <TabsTrigger value="history">History <span className="num text-text-muted">{c.activities.length}</span></TabsTrigger>
                  <TabsTrigger value="deals">Deals <span className="num text-text-muted">{c.deals.length}</span></TabsTrigger>
                  {canAccess(user.role, "proposals") && <TabsTrigger value="proposals">Proposals <span className="num text-text-muted">{c.proposals.length}</span></TabsTrigger>}
                  <TabsTrigger value="tasks">Tasks</TabsTrigger>
                </TabsList>
                <TabsContent value="history"><Timeline items={c.activities} /></TabsContent>
                <TabsContent value="deals">
                  <MiniList icon={Handshake} empty="No deals yet" items={c.deals.map((d) => ({ id: d.id, href: `/deals/${d.id}`, title: d.title, meta: `Close ${fmtDate(d.expectedCloseDate)}`, badge: <StagePill name={d.stage.name} tone={d.stage.tone} />, right: money(d.value, d.currency) }))} />
                </TabsContent>
                <TabsContent value="proposals">
                  <MiniList icon={FileText} empty="No proposals yet" items={c.proposals.map((p) => ({ id: p.id, href: `/proposals/${p.id}`, title: `${p.number} · ${p.title}`, badge: <ProposalStatusBadge status={p.status} />, right: money(p.total, p.currency) }))} />
                </TabsContent>
                <TabsContent value="tasks"><TasksPanel tasks={c.tasks} links={{ contactId: c.id, companyId: c.companyId ?? undefined }} defaultTitle={`Follow up with ${name}`} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Log activity</CardTitle></CardHeader>
            <CardContent className="pt-4"><LogActivity links={{ contactId: c.id, companyId: c.companyId ?? undefined }} /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
