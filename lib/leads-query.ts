import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { plain } from "./plain";

export const leadListInclude = {
  stage: { select: { name: true, tone: true } },
  source: { select: { name: true } },
  service: { select: { name: true } },
  owner: { select: { id: true, name: true } },
  tasks: { where: { status: { not: "DONE" }, deletedAt: null }, orderBy: { dueAt: "asc" }, take: 1, select: { dueAt: true } },
} satisfies Prisma.LeadInclude;

export async function listLeads(where: Prisma.LeadWhereInput, orderBy: Prisma.LeadOrderByWithRelationInput[], skip = 0, take = 50) {
  const [rows, total] = await Promise.all([
    prisma.lead.findMany({ where, orderBy, skip, take, include: leadListInclude }),
    prisma.lead.count({ where }),
  ]);
  return {
    total,
    leads: plain(rows).map(({ tasks, ...l }) => ({ ...l, nextTask: tasks[0] ?? null })),
  };
}
