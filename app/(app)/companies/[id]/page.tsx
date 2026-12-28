import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, Mail, Phone, MapPin, Factory, UserRound, Handshake, FolderKanban, Receipt, FileText, Wallet, TrendingUp, CircleDollarSign } from "lucide-react";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { companyScope } from "@/lib/scope";
import { canAccess } from "@/lib/rbac";
import { getRates, toUsd } from "@/lib/currency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/components/shared/kpi-card";
import { MiniList } from "@/components/shared/mini-list";
import { StagePill } from "@/components/shared/stage-pill";
import { InvoiceStatusBadge, ProjectStatusBadge, ProposalStatusBadge, invoiceDisplayStatus } from "@/components/shared/badges";
import { CompanyDetailActions, AddContactButton } from "@/components/clients/client-actions";
import { LogActivity } from "@/components/activities/log-activity";
import { Timeline } from "@/components/records/timeline";
import { TasksPanel } from "@/components/records/tasks-panel";
import { FilesPanel } from "@/components/records/files-panel";
import { contactName, fmtDate, money } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("companies");
  const c = await prisma.company.findFirst({ where: { AND: [companyScope(user), { id: (await params).id }] }, select: { name: true } });
  return { title: c?.name ?? "Company" };
}

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("companies");
  const { id } = await params;
  const row = await prisma.company.findFirst({
    where: { AND: [companyScope(user), { id }] },
    include: {
      owner: { select: { id: true, name: true } },
      contacts: { where: { deletedAt: null }, orderBy: { firstName: "asc" } },
      deals: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, include: { stage: true, owner: { select: { name: true } } } },
      projects: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } },
      proposals: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      invoices: { where: { deletedAt: null }, orderBy: { issueDate: "desc" } },
      activities: { orderBy: { occurredAt: "desc" }, take: 200, include: { user: { select: { name: true } } } },
      tasks: { where: { deletedAt: null }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], include: { assignee: { select: { name: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
    },
  });
  if (!row) notFound();
  const c = plain(row);
  const rates = await getRates();
  const usd = (v: number, cur: string) => toUsd(v, cur, rates);
  const won = c.deals.filter((d) => d.stage.isWon).reduce((a, d) => a + usd(d.value, d.currency), 0);
  const open = c.deals.filter((d) => !d.stage.isWon && !d.stage.isLost).reduce((a, d) => a + usd(d.value, d.currency), 0);
  const billed = c.invoices.filter((i) => i.status !== "DRAFT" && i.status !== "CANCELLED");
  const invoiced = billed.reduce((a, i) => a + usd(i.total, i.currency), 0);
  const outstanding = billed.reduce((a, i) => a + usd(i.total - i.amountPaid, i.currency), 0);
  const r = user.role;

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-small text-text-muted"><Link href="/companies" className="hover:underline">Companies</Link> / {c.name}</p>
          <h1 className="font-heading text-h3 text-heading md:text-h2">{c.name}</h1>
          <p className="mt-1 text-ui text-text-muted">{[c.industry, [c.city, c.country].filter(Boolean).join(", "), c.owner ? `Owner: ${c.owner.name}` : null].filter(Boolean).join(" · ")}</p>
        </div>
        <CompanyDetailActions company={{ id: c.id, name: c.name, industry: c.industry ?? "", website: c.website ?? "", email: c.email ?? "", phone: c.phone ?? "", country: c.country ?? "", city: c.city ?? "", address: c.address ?? "", notes: c.notes ?? "", ownerId: c.ownerId ?? "" }} />
      </div>

      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Revenue won" value={money(won, "USD", { compact: true })} icon={TrendingUp} tone="success" hint={`${c.deals.filter((d) => d.stage.isWon).length} won deals`} />
        <KpiCard label="Open pipeline" value={money(open, "USD", { compact: true })} icon={Wallet} hint={`${c.deals.filter((d) => !d.stage.isWon && !d.stage.isLost).length} open deals`} />
        <KpiCard label="Invoiced" value={money(invoiced, "USD", { compact: true })} icon={Receipt} hint={`${billed.length} invoices`} />
        <KpiCard label="Outstanding" value={money(outstanding, "USD", { compact: true })} icon={CircleDollarSign} tone={outstanding > 0.5 ? "danger" : "navy"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="grid gap-3 pt-4 text-ui">
              {[
                [Globe, c.website && <a href={`https://${c.website.replace(/^https?:\/\//, "")}`} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{c.website}</a>],
                [Mail, c.email && <a href={`mailto:${c.email}`} className="text-link hover:underline">{c.email}</a>],
                [Phone, c.phone && <a href={`tel:${c.phone}`} className="num text-link hover:underline">{c.phone}</a>],
                [MapPin, c.address ?? [c.city, c.country].filter(Boolean).join(", ")],
                [Factory, c.industry],
              ].map(([Icon, v], i) => {
                const I = Icon as typeof Globe;
                return (
                  <div key={i} className="flex items-start gap-3">
                    <I className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                    <span className="min-w-0 break-words">{(v as React.ReactNode) || <span className="text-text-muted">—</span>}</span>
                  </div>
                );
              })}
              {c.notes && <p className="mt-2 whitespace-pre-line border-t border-line-subtle pt-3 text-text">{c.notes}</p>}
              <p className="text-small text-text-muted">Client since {fmtDate(c.createdAt)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Contacts</CardTitle>
              <AddContactButton companyId={c.id} companyName={c.name} variant="secondary" />
            </CardHeader>
            <CardContent className="pt-4">
              <MiniList
                icon={UserRound}
                empty="No contacts yet"
                items={c.contacts.map((p) => ({ id: p.id, href: `/contacts/${p.id}`, title: contactName(p), meta: [p.jobTitle, p.email ?? p.phone].filter(Boolean).join(" · ") }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Card>
            <CardContent>
              <Tabs defaultValue="deals">
                <TabsList className="mb-5">
                  <TabsTrigger value="deals">Deals <span className="num text-text-muted">{c.deals.length}</span></TabsTrigger>
                  {canAccess(r, "projects") && <TabsTrigger value="projects">Projects <span className="num text-text-muted">{c.projects.length}</span></TabsTrigger>}
                  {canAccess(r, "proposals") && <TabsTrigger value="proposals">Proposals <span className="num text-text-muted">{c.proposals.length}</span></TabsTrigger>}
                  {canAccess(r, "invoices") && <TabsTrigger value="invoices">Invoices <span className="num text-text-muted">{c.invoices.length}</span></TabsTrigger>}
                  <TabsTrigger value="history">History <span className="num text-text-muted">{c.activities.length}</span></TabsTrigger>
                  <TabsTrigger value="tasks">Tasks</TabsTrigger>
                  <TabsTrigger value="files">Files <span className="num text-text-muted">{c.attachments.length}</span></TabsTrigger>
                </TabsList>
                <TabsContent value="deals">
                  <MiniList icon={Handshake} empty="No deals yet" items={c.deals.map((d) => ({ id: d.id, href: canAccess(r, "deals") ? `/deals/${d.id}` : "#", title: d.title, meta: `${d.owner?.name ?? "Unassigned"} · close ${fmtDate(d.expectedCloseDate)}`, badge: <StagePill name={d.stage.name} tone={d.stage.tone} />, right: money(d.value, d.currency) }))} />
                </TabsContent>
                <TabsContent value="projects">
                  <MiniList icon={FolderKanban} empty="No projects yet" items={c.projects.map((p) => ({ id: p.id, href: `/projects/${p.id}`, title: p.name, meta: `Deadline ${fmtDate(p.deadline)}`, badge: <ProjectStatusBadge status={p.status} /> }))} />
                </TabsContent>
                <TabsContent value="proposals">
                  <MiniList icon={FileText} empty="No proposals yet" items={c.proposals.map((p) => ({ id: p.id, href: `/proposals/${p.id}`, title: `${p.number} · ${p.title}`, meta: fmtDate(p.issueDate), badge: <ProposalStatusBadge status={p.status} />, right: money(p.total, p.currency) }))} />
                </TabsContent>
                <TabsContent value="invoices">
                  <MiniList icon={Receipt} empty="No invoices yet" items={c.invoices.map((i) => ({ id: i.id, href: `/invoices/${i.id}`, title: i.number, meta: `Due ${fmtDate(i.dueDate)} · paid ${money(i.amountPaid, i.currency)}`, badge: <InvoiceStatusBadge status={invoiceDisplayStatus(i)} />, right: money(i.total, i.currency) }))} />
                </TabsContent>
                <TabsContent value="history"><Timeline items={c.activities} /></TabsContent>
                <TabsContent value="tasks"><TasksPanel tasks={c.tasks} links={{ companyId: c.id }} defaultTitle={`Follow up with ${c.name}`} /></TabsContent>
                <TabsContent value="files"><FilesPanel files={c.attachments} links={{ companyId: c.id }} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Log activity</CardTitle></CardHeader>
            <CardContent className="pt-4"><LogActivity links={{ companyId: c.id }} /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
