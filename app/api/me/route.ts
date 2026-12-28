import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { notificationPrefsSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";

const schema = z.union([
  z.object({ kind: z.literal("prefs"), prefs: notificationPrefsSchema }),
  z.object({ kind: z.literal("profile"), name: z.string().trim().min(2, "Name is required"), title: z.string().trim().max(80).optional().nullable(), phone: z.string().trim().max(40).optional().nullable() }),
  z.object({ kind: z.literal("password"), current: z.string().min(1, "Enter your current password"), next: z.string().min(8, "At least 8 characters") }),
]);

export const PATCH = route({}, async ({ user, req }) => {
  const data = await body(req, schema);
  if (data.kind === "prefs") {
    await prisma.user.update({ where: { id: user.id }, data: data.prefs });
    return { ok: true };
  }
  if (data.kind === "profile") {
    await prisma.user.update({ where: { id: user.id }, data: { name: data.name, title: data.title || null, phone: data.phone || null } });
    await audit(user.id, "UPDATE", "User", user.id, "Updated own profile");
    return { ok: true };
  }
  const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(data.current, me.passwordHash))) throw badRequest("Your current password is incorrect.");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(data.next, 10) } });
  await audit(user.id, "UPDATE", "User", user.id, "Changed own password");
  return { ok: true };
});
