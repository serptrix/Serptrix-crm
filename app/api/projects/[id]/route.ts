import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { projectSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { assertLinksVisible } from "@/lib/related";
import { findProjectForUser } from "@/lib/projects-server";


export const PATCH = route({ module: "projects", write: true }, async ({ user, req, params }) => {
  const id = params.id;
  const before = await findProjectForUser(user, id);
  const data = await body(req, projectSchema.partial());
  await assertLinksVisible(user, { companyId: data.companyId, dealId: data.dealId });
  const after = await prisma.project.update({ where: { id }, data: { ...data, description: data.description === undefined ? undefined : data.description || null } });
  const changes = diff(before as never, data as never);
  if (before.status !== after.status) {
    await prisma.activity.create({ data: { type: "SYSTEM", subject: `Status changed to ${after.status.replace(/_/g, " ").toLowerCase()}`, userId: user.id, projectId: id, companyId: after.companyId } });
  }
  if (after.managerId && after.managerId !== before.managerId && after.managerId !== user.id) {
    await notify([after.managerId], "PROJECT", `You're managing ${after.name}`, { link: `/projects/${id}`, actorId: user.id });
  }
  await audit(user.id, "UPDATE", "Project", id, `Updated project ${after.name}`, changes as never);
  return { ok: true };
});

export const DELETE = route({ module: "projects", action: "delete" }, async ({ user, params }) => {
  const id = params.id;
  const p = await findProjectForUser(user, id);
  await prisma.project.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Project", id, `Moved project ${p.name} to trash`);
  return { ok: true };
});
