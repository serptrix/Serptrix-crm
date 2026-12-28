import { prisma } from "@/lib/prisma";
import { body, notFound, route } from "@/lib/api";
import { milestoneSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { projectScope } from "@/lib/scope";
import type { CurrentUser } from "@/lib/session";


async function find(user: CurrentUser, id: string) {
  const m = await prisma.milestone.findFirst({ where: { id, project: projectScope(user) }, include: { project: { select: { id: true, name: true, companyId: true } } } });
  if (!m) throw notFound("Milestone");
  return m;
}

export const PATCH = route({ module: "projects", write: true }, async ({ user, req, params }) => {
  const id = params.id;
  const m = await find(user, id);
  const data = await body(req, milestoneSchema.partial());
  const completed = data.completed;
  await prisma.milestone.update({
    where: { id },
    data: { ...data, completedAt: completed === undefined ? undefined : completed ? new Date() : null },
  });
  if (completed !== undefined && completed !== m.completed) {
    await prisma.activity.create({ data: { type: "SYSTEM", subject: `${completed ? "Completed" : "Reopened"} milestone: ${m.title}`, userId: user.id, projectId: m.project.id, companyId: m.project.companyId } });
  }
  await audit(user.id, "UPDATE", "Milestone", id, `Updated milestone "${m.title}" on ${m.project.name}`);
  return { ok: true };
});

export const DELETE = route({ module: "projects", write: true }, async ({ user, params }) => {
  const id = params.id;
  const m = await find(user, id);
  await prisma.task.updateMany({ where: { milestoneId: id }, data: { milestoneId: null } });
  await prisma.milestone.delete({ where: { id } });
  await audit(user.id, "DELETE", "Milestone", id, `Removed milestone "${m.title}" from ${m.project.name}`);
  return { ok: true };
});
