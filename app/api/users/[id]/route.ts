import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { badRequest, body, notFound, route } from "@/lib/api";
import { userSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";

export const PATCH = route({ module: "team", action: "manageUsers" }, async ({ user, req, params }) => {
  const before = await prisma.user.findFirst({ where: { id: params.id, deletedAt: null } });
  if (!before) throw notFound("User");
  const data = await body(req, userSchema);
  if (before.id === user.id && (data.role !== "ADMIN" || !data.active)) throw badRequest("You can't remove your own admin access or deactivate yourself.");
  const dupe = await prisma.user.findFirst({ where: { email: data.email, NOT: { id: before.id } } });
  if (dupe) throw badRequest("Another user already uses this email.");
  if (data.managerId === before.id) throw badRequest("Someone can't be their own manager.");
  const { password, ...rest } = data;
  const after = await prisma.user.update({
    where: { id: before.id },
    data: {
      ...rest,
      managerId: rest.role === "SALES_EXECUTIVE" ? rest.managerId : null,
      ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    },
  });
  // A manager who is no longer a manager releases their team
  if (before.role === "SALES_MANAGER" && after.role !== "SALES_MANAGER") await prisma.user.updateMany({ where: { managerId: before.id }, data: { managerId: null } });
  const changes = diff(before as never, rest as never);
  if (password) (changes as Record<string, unknown>).password = { from: "•••", to: "reset" };
  await audit(user.id, "UPDATE", "User", after.id, `Updated user ${after.name}`, changes as never);
  return { ok: true };
});
