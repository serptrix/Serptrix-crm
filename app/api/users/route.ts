import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { userSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

export const POST = route({ module: "team", action: "manageUsers" }, async ({ user, req }) => {
  const data = await body(req, userSchema);
  if (!data.password) throw badRequest("Set an initial password (at least 8 characters).");
  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw badRequest("A user with this email already exists.");
  const { password, ...rest } = data;
  const u = await prisma.user.create({
    data: { ...rest, managerId: rest.role === "SALES_EXECUTIVE" ? rest.managerId : null, passwordHash: await bcrypt.hash(password, 10) },
  });
  await audit(user.id, "CREATE", "User", u.id, `Added ${u.name} as ${u.role.replace(/_/g, " ").toLowerCase()}`);
  await notify([u.id], "SYSTEM", `Welcome to SERPTRIX CRM, ${u.name.split(" ")[0]}`, { body: "Your account is ready. Set your notification preferences from your profile.", link: "/profile" });
  return { id: u.id };
});
