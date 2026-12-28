import { prisma } from "@/lib/prisma";
import { body, notFound, route } from "@/lib/api";
import { contactSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { contactScope } from "@/lib/scope";
import { assertLinksVisible } from "@/lib/related";
import type { CurrentUser } from "@/lib/session";

async function find(user: CurrentUser, id: string) {
  const c = await prisma.contact.findFirst({ where: { AND: [contactScope(user), { id }] } });
  if (!c) throw notFound("Contact");
  return c;
}

export const PATCH = route({ module: "contacts", write: true }, async ({ user, req, params }) => {
  const before = await find(user, params.id);
  const data = await body(req, contactSchema);
  await assertLinksVisible(user, { companyId: data.companyId });
  if (!canDo(user.role, "assign")) data.ownerId = before.ownerId;
  const c = await prisma.contact.update({ where: { id: before.id }, data: { ...data, notes: data.notes || null } });
  await audit(user.id, "UPDATE", "Contact", c.id, `Updated contact ${c.firstName} ${c.lastName ?? ""}`.trim(), diff(before as never, data as never) as never);
  return { id: c.id };
});

export const DELETE = route({ module: "contacts", action: "delete" }, async ({ user, params }) => {
  const c = await find(user, params.id);
  await prisma.contact.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Contact", c.id, `Moved contact ${c.firstName} ${c.lastName ?? ""} to trash`.trim());
  return { ok: true };
});
