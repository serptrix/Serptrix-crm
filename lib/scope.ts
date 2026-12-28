import type { Prisma } from "@prisma/client";
import type { CurrentUser } from "./session";

/**
 * Row-level scope by owner. Admin sees all; a manager sees their team plus unassigned
 * records; an executive sees only their own records.
 */
export function ownerWhere(user: Pick<CurrentUser, "role" | "teamIds" | "id">, field = "ownerId") {
  if (user.teamIds === null) return {};
  if (user.role === "SALES_MANAGER") {
    return { OR: [{ [field]: { in: user.teamIds } }, { [field]: null }] };
  }
  return { [field]: user.id };
}

export function leadScope(user: CurrentUser): Prisma.LeadWhereInput {
  if (user.role === "PROJECT_MANAGER") return { id: "__none__" };
  return { deletedAt: null, ...ownerWhere(user) };
}

export function dealScope(user: CurrentUser): Prisma.DealWhereInput {
  if (user.role === "PROJECT_MANAGER") return { deletedAt: null, stage: { isWon: true } };
  return { deletedAt: null, ...ownerWhere(user) };
}

export function companyScope(user: CurrentUser): Prisma.CompanyWhereInput {
  if (user.role === "SALES_EXECUTIVE") {
    return { deletedAt: null, OR: [{ ownerId: user.id }, { deals: { some: { ownerId: user.id } } }, { leads: { some: { ownerId: user.id } } }] };
  }
  return { deletedAt: null };
}

export function contactScope(user: CurrentUser): Prisma.ContactWhereInput {
  if (user.role === "SALES_EXECUTIVE") {
    return { deletedAt: null, OR: [{ ownerId: user.id }, { company: { ownerId: user.id } }, { deals: { some: { ownerId: user.id } } }] };
  }
  return { deletedAt: null };
}

export function taskScope(user: CurrentUser): Prisma.TaskWhereInput {
  if (user.role === "ADMIN") return { deletedAt: null };
  if (user.role === "PROJECT_MANAGER") {
    return { deletedAt: null, OR: [{ assigneeId: user.id }, { createdById: user.id }, { project: { managerId: user.id } }] };
  }
  return { deletedAt: null, ...ownerWhere(user, "assigneeId") };
}

export function activityScope(user: CurrentUser): Prisma.ActivityWhereInput {
  if (user.role === "ADMIN") return {};
  if (user.role === "PROJECT_MANAGER") return { OR: [{ userId: user.id }, { project: { managerId: user.id } }] };
  return ownerWhere(user, "userId");
}

export function proposalScope(user: CurrentUser): Prisma.ProposalWhereInput {
  if (user.role === "SALES_EXECUTIVE") return { deletedAt: null, createdById: user.id };
  return { deletedAt: null };
}

export function projectScope(user: CurrentUser): Prisma.ProjectWhereInput {
  if (user.role === "SALES_EXECUTIVE") return { id: "__none__" };
  return { deletedAt: null };
}

export function invoiceScope(user: CurrentUser): Prisma.InvoiceWhereInput {
  if (user.role === "SALES_EXECUTIVE") return { id: "__none__" };
  if (user.role === "PROJECT_MANAGER") return { deletedAt: null, project: { managerId: user.id } };
  return { deletedAt: null };
}
