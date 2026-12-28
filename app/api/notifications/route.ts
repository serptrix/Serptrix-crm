import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";

/** Turns due reminders into notifications (lazy, so no cron is needed). */
async function deliverReminders(userId: string) {
  const now = new Date();
  const due = await prisma.task.findMany({
    where: {
      assigneeId: userId,
      deletedAt: null,
      status: { not: "DONE" },
      reminderSent: false,
      OR: [{ reminderAt: { lte: now } }, { reminderAt: null, dueAt: { lte: now } }],
    },
    select: { id: true, title: true, dueAt: true, leadId: true },
    take: 50,
  });
  if (!due.length) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { notifyTaskDue: true } });
  if (user?.notifyTaskDue) {
    await prisma.notification.createMany({
      data: due.map((t) => ({
        userId,
        type: "TASK_DUE",
        title: t.dueAt < now ? `Overdue: ${t.title}` : `Reminder: ${t.title}`,
        body: `Due ${t.dueAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`,
        link: t.leadId ? `/leads/${t.leadId}` : `/tasks?task=${t.id}`,
      })),
    });
  }
  await prisma.task.updateMany({ where: { id: { in: due.map((t) => t.id) } }, data: { reminderSent: true } });
}

export const GET = route({}, async ({ user }) => {
  await deliverReminders(user.id);
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return { items, unread };
});

export const PATCH = route({}, async ({ user, req }) => {
  const data = await body(req, z.object({ all: z.boolean().optional(), ids: z.array(z.string()).optional() }));
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null, ...(data.all ? {} : { id: { in: data.ids ?? [] } }) },
    data: { readAt: new Date() },
  });
  return { ok: true };
});
