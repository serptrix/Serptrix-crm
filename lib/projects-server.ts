import "server-only";
import { prisma } from "./prisma";
import { projectScope } from "./scope";
import { notFound } from "./api";
import type { CurrentUser } from "./session";

export async function findProjectForUser(user: CurrentUser, id: string) {
  const p = await prisma.project.findFirst({ where: { AND: [projectScope(user), { id }] } });
  if (!p) throw notFound("Project");
  return p;
}

/** Progress = completed milestones share, falling back to done-task share. */
export function projectProgress(milestones: { completed: boolean }[], tasks: { status: string }[]) {
  if (milestones.length) return Math.round((milestones.filter((m) => m.completed).length / milestones.length) * 100);
  if (tasks.length) return Math.round((tasks.filter((t) => t.status === "DONE").length / tasks.length) * 100);
  return 0;
}
