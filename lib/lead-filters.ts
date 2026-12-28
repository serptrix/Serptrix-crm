import type { Prisma } from "@prisma/client";
import { endOfDay, startOfDay } from "date-fns";
import type { CurrentUser } from "./session";
import { leadScope } from "./scope";

export type LeadFilters = {
  q?: string;
  stage?: string;
  source?: string;
  service?: string;
  owner?: string;
  priority?: string;
  tag?: string;
  from?: string;
  to?: string;
  sort?: string;
  page?: string;
};

export const LEAD_FILTER_KEYS = ["q", "stage", "source", "service", "owner", "priority", "tag", "from", "to"] as const;

export function parseLeadFilters(sp: Record<string, string | string[] | undefined> | URLSearchParams): LeadFilters {
  const get = (k: string) => {
    const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  return Object.fromEntries(
    [...LEAD_FILTER_KEYS, "sort", "page"].map((k) => [k, get(k)]).filter(([, v]) => v),
  ) as LeadFilters;
}

export function leadWhere(user: CurrentUser, f: LeadFilters): Prisma.LeadWhereInput {
  const and: Prisma.LeadWhereInput[] = [leadScope(user)];
  if (f.q) {
    const like = { contains: f.q, mode: "insensitive" as const };
    and.push({ OR: [{ name: like }, { company: like }, { email: like }, { phone: like }, { whatsapp: like }, { city: like }, { country: like }] });
  }
  if (f.stage) and.push({ stageId: { in: f.stage.split(",") } });
  if (f.source) and.push({ sourceId: { in: f.source.split(",") } });
  if (f.service) and.push({ serviceId: { in: f.service.split(",") } });
  if (f.priority) and.push({ priority: { in: f.priority.split(",") as Prisma.EnumPriorityFilter["in"] } });
  if (f.tag) and.push({ tags: { has: f.tag.toLowerCase() } });
  if (f.owner === "me") and.push({ ownerId: user.id });
  else if (f.owner === "unassigned") and.push({ ownerId: null });
  else if (f.owner) and.push({ ownerId: { in: f.owner.split(",") } });
  if (f.from || f.to) {
    and.push({
      createdAt: {
        ...(f.from ? { gte: startOfDay(new Date(f.from)) } : {}),
        ...(f.to ? { lte: endOfDay(new Date(f.to)) } : {}),
      },
    });
  }
  return { AND: and };
}

export function leadOrderBy(sort?: string): Prisma.LeadOrderByWithRelationInput[] {
  const [field, dir] = (sort ?? "createdAt.desc").split(".") as [string, "asc" | "desc"];
  const d = dir === "asc" ? "asc" : "desc";
  switch (field) {
    case "name": return [{ name: d }];
    case "budget": return [{ budget: { sort: d, nulls: "last" } }];
    case "stage": return [{ stage: { order: d } }, { createdAt: "desc" }];
    case "priority": return [{ priority: d }, { createdAt: "desc" }];
    case "owner": return [{ owner: { name: d } }];
    default: return [{ createdAt: d }];
  }
}
