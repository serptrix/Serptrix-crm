import "server-only";
import { prisma } from "./prisma";
import { companyScope, contactScope, dealScope, invoiceScope, leadScope, projectScope, proposalScope, taskScope } from "./scope";
import type { CurrentUser } from "./session";

export const TRASH_TYPES = ["lead", "deal", "company", "contact", "task", "proposal", "project", "invoice"] as const;
export type TrashType = (typeof TRASH_TYPES)[number];

export const TRASH_LABELS: Record<TrashType, { one: string; many: string; entity: string; href: (id: string) => string }> = {
  lead: { one: "Lead", many: "Leads", entity: "Lead", href: (id) => `/leads/${id}` },
  deal: { one: "Deal", many: "Deals", entity: "Deal", href: (id) => `/deals/${id}` },
  company: { one: "Company", many: "Companies", entity: "Company", href: (id) => `/companies/${id}` },
  contact: { one: "Contact", many: "Contacts", entity: "Contact", href: (id) => `/contacts/${id}` },
  task: { one: "Task", many: "Tasks", entity: "Task", href: (id) => `/tasks?task=${id}` },
  proposal: { one: "Proposal", many: "Proposals", entity: "Proposal", href: (id) => `/proposals/${id}` },
  project: { one: "Project", many: "Projects", entity: "Project", href: (id) => `/projects/${id}` },
  invoice: { one: "Invoice", many: "Invoices", entity: "Invoice", href: (id) => `/invoices/${id}` },
};

export type TrashItem = { type: TrashType; id: string; title: string; subtitle: string | null; deletedAt: Date };

const gone = { not: null } as const;

/** Soft-deleted records the user is allowed to see, newest first. */
export async function listTrash(user: CurrentUser, type?: TrashType): Promise<TrashItem[]> {
  const want = (t: TrashType) => !type || type === t;
  const sel = { orderBy: { deletedAt: "desc" as const }, take: 200 };
  const [leads, deals, companies, contacts, tasks, proposals, projects, invoices] = await Promise.all([
    want("lead") ? prisma.lead.findMany({ where: { ...leadScope(user), deletedAt: gone }, select: { id: true, name: true, company: true, deletedAt: true }, ...sel }) : [],
    want("deal") ? prisma.deal.findMany({ where: { ...dealScope(user), deletedAt: gone }, select: { id: true, title: true, company: { select: { name: true } }, deletedAt: true }, ...sel }) : [],
    want("company") ? prisma.company.findMany({ where: { ...companyScope(user), deletedAt: gone }, select: { id: true, name: true, industry: true, deletedAt: true }, ...sel }) : [],
    want("contact") ? prisma.contact.findMany({ where: { ...contactScope(user), deletedAt: gone }, select: { id: true, firstName: true, lastName: true, email: true, deletedAt: true }, ...sel }) : [],
    want("task") ? prisma.task.findMany({ where: { ...taskScope(user), deletedAt: gone }, select: { id: true, title: true, assignee: { select: { name: true } }, deletedAt: true }, ...sel }) : [],
    want("proposal") ? prisma.proposal.findMany({ where: { ...proposalScope(user), deletedAt: gone }, select: { id: true, number: true, title: true, deletedAt: true }, ...sel }) : [],
    want("project") ? prisma.project.findMany({ where: { ...projectScope(user), deletedAt: gone }, select: { id: true, name: true, company: { select: { name: true } }, deletedAt: true }, ...sel }) : [],
    want("invoice") ? prisma.invoice.findMany({ where: { ...invoiceScope(user), deletedAt: gone }, select: { id: true, number: true, company: { select: { name: true } }, deletedAt: true }, ...sel }) : [],
  ]);
  const items: TrashItem[] = [
    ...leads.map((r) => ({ type: "lead" as const, id: r.id, title: r.name, subtitle: r.company, deletedAt: r.deletedAt! })),
    ...deals.map((r) => ({ type: "deal" as const, id: r.id, title: r.title, subtitle: r.company?.name ?? null, deletedAt: r.deletedAt! })),
    ...companies.map((r) => ({ type: "company" as const, id: r.id, title: r.name, subtitle: r.industry, deletedAt: r.deletedAt! })),
    ...contacts.map((r) => ({ type: "contact" as const, id: r.id, title: `${r.firstName} ${r.lastName ?? ""}`.trim(), subtitle: r.email, deletedAt: r.deletedAt! })),
    ...tasks.map((r) => ({ type: "task" as const, id: r.id, title: r.title, subtitle: r.assignee ? `Assigned to ${r.assignee.name}` : null, deletedAt: r.deletedAt! })),
    ...proposals.map((r) => ({ type: "proposal" as const, id: r.id, title: `${r.number} · ${r.title}`, subtitle: null, deletedAt: r.deletedAt! })),
    ...projects.map((r) => ({ type: "project" as const, id: r.id, title: r.name, subtitle: r.company?.name ?? null, deletedAt: r.deletedAt! })),
    ...invoices.map((r) => ({ type: "invoice" as const, id: r.id, title: r.number, subtitle: r.company?.name ?? null, deletedAt: r.deletedAt! })),
  ];
  return items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

/** Finds one trashed record within the user's scope. */
export async function findTrashed(user: CurrentUser, type: TrashType, id: string) {
  const items = await listTrash(user, type);
  return items.find((i) => i.id === id) ?? null;
}

export async function restoreRecord(type: TrashType, id: string) {
  const data = { deletedAt: null };
  switch (type) {
    case "lead": return prisma.lead.update({ where: { id }, data });
    case "deal": return prisma.deal.update({ where: { id }, data });
    case "company": return prisma.company.update({ where: { id }, data });
    case "contact": return prisma.contact.update({ where: { id }, data });
    case "task": return prisma.task.update({ where: { id }, data });
    case "proposal": return prisma.proposal.update({ where: { id }, data });
    case "project": return prisma.project.update({ where: { id }, data });
    case "invoice": return prisma.invoice.update({ where: { id }, data });
  }
}
