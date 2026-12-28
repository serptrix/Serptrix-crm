import "server-only";
import { prisma } from "./prisma";
import type { CurrentUser } from "./session";
import { companyScope, contactScope, dealScope, leadScope, projectScope } from "./scope";
import { forbidden } from "./api";

type Links = { leadId?: string | null; dealId?: string | null; companyId?: string | null; contactId?: string | null; projectId?: string | null };

/** Verifies the user can see every record an activity/task/file is being attached to. */
export async function assertLinksVisible(user: CurrentUser, links: Links) {
  const checks: Promise<unknown>[] = [];
  const need = (p: Promise<unknown>) => checks.push(p.then((r) => { if (!r) throw forbidden("You can't attach this to that record."); }));
  if (links.leadId) need(prisma.lead.findFirst({ where: { AND: [leadScope(user), { id: links.leadId }] }, select: { id: true } }));
  if (links.dealId) need(prisma.deal.findFirst({ where: { AND: [dealScope(user), { id: links.dealId }] }, select: { id: true } }));
  if (links.companyId) need(prisma.company.findFirst({ where: { AND: [companyScope(user), { id: links.companyId }] }, select: { id: true } }));
  if (links.contactId) need(prisma.contact.findFirst({ where: { AND: [contactScope(user), { id: links.contactId }] }, select: { id: true } }));
  if (links.projectId) need(prisma.project.findFirst({ where: { AND: [projectScope(user), { id: links.projectId }] }, select: { id: true } }));
  await Promise.all(checks);
}

/** Fills in company/contact from a lead or deal so history shows on the client record too. */
export async function inheritLinks(links: Links): Promise<Links> {
  const out = { ...links };
  if (out.leadId && (!out.companyId || !out.contactId)) {
    const lead = await prisma.lead.findUnique({ where: { id: out.leadId }, select: { companyId: true, contactId: true } });
    out.companyId ??= lead?.companyId ?? null;
    out.contactId ??= lead?.contactId ?? null;
  }
  if (out.dealId && (!out.companyId || !out.contactId)) {
    const deal = await prisma.deal.findUnique({ where: { id: out.dealId }, select: { companyId: true, contactId: true } });
    out.companyId ??= deal?.companyId ?? null;
    out.contactId ??= deal?.contactId ?? null;
  }
  if (out.projectId && !out.companyId) {
    const project = await prisma.project.findUnique({ where: { id: out.projectId }, select: { companyId: true } });
    out.companyId ??= project?.companyId ?? null;
  }
  return out;
}
