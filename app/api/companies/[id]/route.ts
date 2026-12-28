import { prisma } from "@/lib/prisma";
import { body, notFound, route } from "@/lib/api";
import { companySchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { companyScope } from "@/lib/scope";
import type { CurrentUser } from "@/lib/session";

async function find(user: CurrentUser, id: string) {
  const c = await prisma.company.findFirst({ where: { AND: [companyScope(user), { id }] } });
  if (!c) throw notFound("Company");
  return c;
}

export const PATCH = route({ module: "companies", write: true }, async ({ user, req, params }) => {
  const before = await find(user, params.id);
  const data = await body(req, companySchema);
  if (!canDo(user.role, "assign")) data.ownerId = before.ownerId;
  const c = await prisma.company.update({ where: { id: before.id }, data: { ...data, notes: data.notes || null } });
  await audit(user.id, "UPDATE", "Company", c.id, `Updated company ${c.name}`, diff(before as never, data as never) as never);
  return { id: c.id };
});

export const DELETE = route({ module: "companies", action: "delete" }, async ({ user, params }) => {
  const c = await find(user, params.id);
  await prisma.company.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Company", c.id, `Moved company ${c.name} to trash`);
  return { ok: true };
});
