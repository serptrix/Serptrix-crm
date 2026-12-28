import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { body, forbidden, route } from "@/lib/api";
import { taskSchema } from "@/lib/validators";
import { assertLinksVisible, inheritLinks } from "@/lib/related";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";
import { taskScope } from "@/lib/scope";

export const GET = route({ module: "tasks" }, async ({ user, req }) => {
  const sp = req.nextUrl.searchParams;
  const range = z.object({ from: z.coerce.date(), to: z.coerce.date() }).parse({ from: sp.get("from"), to: sp.get("to") });
  const tasks = await prisma.task.findMany({
    where: { AND: [taskScope(user), { dueAt: { gte: range.from, lte: range.to } }, sp.get("mine") ? { assigneeId: user.id } : {}] },
    orderBy: { dueAt: "asc" },
    include: { assignee: { select: { id: true, name: true } }, lead: { select: { id: true, name: true } }, deal: { select: { id: true, title: true } }, project: { select: { id: true, name: true } } },
    take: 1000,
  });
  return { tasks };
});

export const POST = route({ module: "tasks" }, async ({ user, req }) => {
  const data = await body(req, taskSchema);
  await assertLinksVisible(user, data);
  const assigneeId = data.assigneeId ?? user.id;
  if (assigneeId !== user.id && !canDo(user.role, "assign") && user.role !== "PROJECT_MANAGER") throw forbidden("You can only create tasks for yourself.");
  const links = await inheritLinks(data);
  const task = await prisma.task.create({
    data: { ...data, ...links, assigneeId, createdById: user.id, completedAt: data.status === "DONE" ? new Date() : null },
  });
  await audit(user.id, "CREATE", "Task", task.id, `Created task "${task.title}"`);
  if (assigneeId !== user.id) {
    await notify([assigneeId], "TASK_ASSIGNED", `New task: ${task.title}`, { body: `Due ${task.dueAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`, link: task.leadId ? `/leads/${task.leadId}` : task.projectId ? `/projects/${task.projectId}` : `/tasks?task=${task.id}`, actorId: user.id });
  }
  return { id: task.id };
});
