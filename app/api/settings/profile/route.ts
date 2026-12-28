import { prisma } from "@/lib/prisma";
import { badRequest, body, route } from "@/lib/api";
import { companyProfileSchema } from "@/lib/validators";
import { audit, diff } from "@/lib/audit";

export const PATCH = route({ module: "settings", action: "manageSettings" }, async ({ user, req }) => {
  const data = await body(req, companyProfileSchema);
  const cur = await prisma.currency.findUnique({ where: { code: data.defaultCurrency } });
  if (!cur?.active) throw badRequest("Turn that currency on before making it the default.");
  const before = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  await prisma.companyProfile.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  await audit(user.id, "UPDATE", "Settings", "1", "Updated company profile", diff((before ?? {}) as never, data as never) as never);
  return { ok: true };
});
