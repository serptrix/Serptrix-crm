import { prisma } from "@/lib/prisma";
import { body, forbidden, notFound, route } from "@/lib/api";
import { targetSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";

export const PATCH = route({ module: "team", action: "editTargets" }, async ({ user, req, params }) => {
  const target = await prisma.user.findFirst({ where: { id: params.id, deletedAt: null } });
  if (!target) throw notFound("User");
  if (user.teamIds !== null && !user.teamIds.includes(target.id)) throw forbidden("You can only set targets for your own team.");
  const data = await body(req, targetSchema);
  await prisma.user.update({ where: { id: target.id }, data });
  await audit(user.id, "UPDATE", "User", target.id, `Updated targets for ${target.name}`, diff(target as never, data as never) as never);
  return { ok: true };
});
