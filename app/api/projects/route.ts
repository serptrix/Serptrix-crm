import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { projectSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { assertLinksVisible } from "@/lib/related";

export const POST = route({ module: "projects", write: true }, async ({ user, req }) => {
  const data = await body(req, projectSchema);
  await assertLinksVisible(user, { companyId: data.companyId, dealId: data.dealId });
  const managerId = data.managerId ?? (user.role === "PROJECT_MANAGER" ? user.id : null);
  const project = await prisma.project.create({ data: { ...data, description: data.description || null, managerId } });
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Project created: ${project.name}`, userId: user.id, projectId: project.id, companyId: project.companyId, dealId: project.dealId } });
  await audit(user.id, "CREATE", "Project", project.id, `Created project ${project.name}`);
  if (managerId && managerId !== user.id) await notify([managerId], "PROJECT", `You're managing ${project.name}`, { link: `/projects/${project.id}`, actorId: user.id });
  return { id: project.id };
});
