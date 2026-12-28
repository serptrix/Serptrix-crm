import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { body, forbidden, notFound, route } from "@/lib/api";
import { taskSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";
import { assertLinksVisible } from "@/lib/related";
import { taskScope } from "@/lib/scope";
import { spawnNextOccurrence } from "@/lib/tasks-server";
import type { CurrentUser } from "@/lib/session";

async function findTask(user: CurrentUser, id: string) {
  const task = await prisma.task.findFirst({ where: { AND: [taskScope(user), { id }] } });
  if (!task) throw notFound("Task");
  return task;
}

const patchSchema = z.union([
  z.object({ status: z.enum(["TODO", "IN_PROGRESS", "DONE"]) }).strict(),
  z.object({ dueAt: z.coerce.date() }).strict(),
  taskSchema,
]);

export const PATCH = route({ module: "tasks" }, async ({ user, req, params }) => {
  const before = await findTask(user, params.id);
  const data = await body(req, patchSchema);
  if ("title" in data) {
    // Only links being changed: a task may sit on a record its assignee can't open
    const changed = (k: "leadId" | "dealId" | "companyId" | "contactId" | "projectId") => (data[k] !== before[k] ? data[k] : null);
    await assertLinksVisible(user, { leadId: changed("leadId"), dealId: changed("dealId"), companyId: changed("companyId"), contactId: changed("contactId"), projectId: changed("projectId") });
    if (data.assigneeId && data.assigneeId !== before.assigneeId && data.assigneeId !== user.id && !canDo(user.role, "assign") && user.role !== "PROJECT_MANAGER") throw forbidden("You can't reassign tasks to other people.");
  }
  const completing = "status" in data && data.status === "DONE" && before.status !== "DONE";
  const reopening = "status" in data && data.status !== "DONE" && before.status === "DONE";
  const task = await prisma.task.update({
    where: { id: before.id },
    data: {
      ...data,
      ...(completing ? { completedAt: new Date() } : reopening ? { completedAt: null } : {}),
      ...("dueAt" in data && data.dueAt.getTime() !== before.dueAt.getTime() ? { reminderSent: false } : {}),
    },
  });
  let next = null;
  if (completing) {
    next = await spawnNextOccurrence(task);
    if (task.leadId) {
      await prisma.activity.create({ data: { type: "SYSTEM", subject: `Completed follow-up "${task.title}"`, userId: user.id, leadId: task.leadId, dealId: task.dealId } });
    }
  }
  if ("assigneeId" in data && data.assigneeId && data.assigneeId !== before.assigneeId) {
    await notify([data.assigneeId], "TASK_ASSIGNED", `Task assigned to you: ${task.title}`, { link: `/tasks?task=${task.id}`, actorId: user.id });
  }
  await audit(user.id, "UPDATE", "Task", task.id, completing ? `Completed task "${task.title}"` : `Updated task "${task.title}"`);
  return { id: task.id, nextId: next?.id, nextDue: next?.dueAt };
});

export const DELETE = route({ module: "tasks" }, async ({ user, params }) => {
  const task = await findTask(user, params.id);
  await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
  await audit(user.id, "DELETE", "Task", task.id, `Moved task "${task.title}" to trash`);
  return { ok: true };
});
