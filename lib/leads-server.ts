import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { leadScope } from "./scope";
import type { CurrentUser } from "./session";
import { notFound } from "./api";

export async function findLeadForUser(user: CurrentUser, id: string) {
  const lead = await prisma.lead.findFirst({ where: { AND: [leadScope(user), { id }] }, include: { stage: true } });
  if (!lead) throw notFound("Lead");
  return lead;
}

/** Finds existing leads that share an email or phone (normalised). */
export async function findDuplicates(email?: string | null, phone?: string | null, excludeId?: string) {
  const or: Prisma.LeadWhereInput[] = [];
  if (email) or.push({ email: { equals: email, mode: "insensitive" } });
  const digits = phone?.replace(/\D/g, "");
  if (digits && digits.length >= 7) {
    or.push({ phone: { contains: digits.slice(-7) } });
    or.push({ whatsapp: { contains: digits.slice(-7) } });
  }
  if (!or.length) return [];
  const rows = await prisma.lead.findMany({
    where: { deletedAt: null, OR: or, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, name: true, email: true, phone: true, whatsapp: true, owner: { select: { name: true } } },
    take: 5,
  });
  // phone "contains last 7 digits" is a pre-filter; confirm on full digits
  return rows.filter(
    (r) =>
      (email && r.email?.toLowerCase() === email.toLowerCase()) ||
      (digits && [r.phone, r.whatsapp].some((p) => p && p.replace(/\D/g, "").endsWith(digits.slice(-9)))),
  );
}
