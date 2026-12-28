import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { milestoneSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { findProjectForUser } from "@/lib/projects-server";


export const POST = route({ module: "projects", write: true }, async ({ user, req, params }) => {
  const id = params.id;
  const project = await findProjectForUser(user, id);
  const data = await body(req, milestoneSchema);
  const last = await prisma.milestone.findFirst({ where: { projectId: id }, orderBy: { order: "desc" }, select: { order: true } });
  const m = await prisma.milestone.create({ data: { projectId: id, title: data.title, dueDate: data.dueDate ?? null, order: (last?.order ?? -1) + 1 } });
  await audit(user.id, "CREATE", "Milestone", m.id, `Added milestone "${m.title}" to ${project.name}`);
  return { id: m.id };
});
