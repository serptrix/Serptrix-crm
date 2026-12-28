import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { canAccess } from "@/lib/rbac";
import { companyScope, contactScope, dealScope, invoiceScope, leadScope, projectScope, proposalScope } from "@/lib/scope";

export const GET = route({}, async ({ user, req }) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return { results: [] };
  const like = { contains: q, mode: "insensitive" as const };
  const take = 6;
  const r = user.role;

  const [leads, companies, contacts, deals, projects, invoices, proposals] = await Promise.all([
    canAccess(r, "leads")
      ? prisma.lead.findMany({
          where: { AND: [leadScope(user), { OR: [{ name: like }, { company: like }, { email: like }, { phone: like }] }] },
          select: { id: true, name: true, company: true, email: true },
          take,
        })
      : [],
    canAccess(r, "companies")
      ? prisma.company.findMany({ where: { AND: [companyScope(user), { OR: [{ name: like }, { email: like }, { website: like }] }] }, select: { id: true, name: true, city: true }, take })
      : [],
    canAccess(r, "contacts")
      ? prisma.contact.findMany({
          where: { AND: [contactScope(user), { OR: [{ firstName: like }, { lastName: like }, { email: like }, { phone: like }] }] },
          select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } },
          take,
        })
      : [],
    canAccess(r, "deals")
      ? prisma.deal.findMany({ where: { AND: [dealScope(user), { title: like }] }, select: { id: true, title: true, company: { select: { name: true } } }, take })
      : [],
    canAccess(r, "projects")
      ? prisma.project.findMany({ where: { AND: [projectScope(user), { name: like }] }, select: { id: true, name: true, company: { select: { name: true } } }, take })
      : [],
    canAccess(r, "invoices")
      ? prisma.invoice.findMany({ where: { AND: [invoiceScope(user), { number: like }] }, select: { id: true, number: true, company: { select: { name: true } } }, take })
      : [],
    canAccess(r, "proposals")
      ? prisma.proposal.findMany({ where: { AND: [proposalScope(user), { OR: [{ number: like }, { title: like }] }] }, select: { id: true, number: true, title: true }, take })
      : [],
  ]);

  return {
    results: [
      ...leads.map((l) => ({ id: l.id, type: "Lead", title: l.name, subtitle: l.company ?? l.email, href: `/leads/${l.id}` })),
      ...companies.map((c) => ({ id: c.id, type: "Company", title: c.name, subtitle: c.city, href: `/companies/${c.id}` })),
      ...contacts.map((c) => ({ id: c.id, type: "Contact", title: [c.firstName, c.lastName].filter(Boolean).join(" "), subtitle: c.company?.name, href: `/contacts/${c.id}` })),
      ...deals.map((d) => ({ id: d.id, type: "Deal", title: d.title, subtitle: d.company?.name, href: `/deals/${d.id}` })),
      ...projects.map((p) => ({ id: p.id, type: "Project", title: p.name, subtitle: p.company?.name, href: `/projects/${p.id}` })),
      ...invoices.map((i) => ({ id: i.id, type: "Invoice", title: i.number, subtitle: i.company?.name, href: `/invoices/${i.id}` })),
      ...proposals.map((p) => ({ id: p.id, type: "Proposal", title: p.number, subtitle: p.title, href: `/proposals/${p.id}` })),
    ],
  };
});
