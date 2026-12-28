import "server-only";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { authOptions } from "./auth";
import { prisma } from "./prisma";
import { canAccess, canWrite, type Module } from "./rbac";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** null = sees everyone; otherwise the user ids whose records this user may see */
  teamIds: string[] | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, active: true, deletedAt: true },
  });
  if (!user || !user.active || user.deletedAt) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, teamIds: await teamIdsFor(user.id, user.role) };
});

export async function teamIdsFor(userId: string, role: Role): Promise<string[] | null> {
  if (role === "ADMIN" || role === "PROJECT_MANAGER") return null;
  if (role === "SALES_MANAGER") {
    const reports = await prisma.user.findMany({ where: { managerId: userId }, select: { id: true } });
    return [userId, ...reports.map((r) => r.id)];
  }
  return [userId];
}

/** For server pages: ensures a signed-in user with access to the module, else redirects. */
export async function requirePage(module?: Module, opts: { write?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (module && !canAccess(user.role, module)) redirect("/forbidden");
  if (module && opts.write && !canWrite(user.role, module)) redirect("/forbidden");
  return user;
}
