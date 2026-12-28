import "server-only";
import { addDays, addMonths, addWeeks } from "date-fns";
import type { Task } from "@prisma/client";
import { prisma } from "./prisma";

/** When a recurring task is completed, create the next occurrence. */
export async function spawnNextOccurrence(task: Task) {
  if (task.recurrence === "NONE") return null;
  const step = (d: Date) => (task.recurrence === "DAILY" ? addDays(d, 1) : task.recurrence === "WEEKLY" ? addWeeks(d, 1) : addMonths(d, 1));
  let nextDue = step(task.dueAt);
  // skip past occurrences so the next one is in the future
  while (nextDue < new Date()) nextDue = step(nextDue);
  if (task.recurrenceEnd && nextDue > task.recurrenceEnd) return null;
  const offset = task.reminderAt ? task.dueAt.getTime() - task.reminderAt.getTime() : null;
  return prisma.task.create({
    data: {
      title: task.title,
      description: task.description,
      type: task.type,
      priority: task.priority,
      dueAt: nextDue,
      reminderAt: offset !== null ? new Date(nextDue.getTime() - offset) : null,
      recurrence: task.recurrence,
      recurrenceEnd: task.recurrenceEnd,
      assigneeId: task.assigneeId,
      createdById: task.createdById,
      leadId: task.leadId,
      dealId: task.dealId,
      companyId: task.companyId,
      contactId: task.contactId,
      projectId: task.projectId,
      milestoneId: task.milestoneId,
    },
  });
}
