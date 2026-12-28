import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { companySchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { companyScope } from "@/lib/scope";

export const GET = route({ module: "companies" }, async ({ user, req }) => {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const companies = await prisma.company.findMany({
    where: { AND: [companyScope(user), q ? { name: { contains: q, mode: "insensitive" } } : {}] },
    select: { id: true, name: true, contacts: { where: { deletedAt: null }, select: { id: true, firstName: true, lastName: true } } },
    orderBy: { name: "asc" },
    take: 50,
  });
  return { companies };
});

export const POST = route({ module: "companies", write: true }, async ({ user, req }) => {
  const data = await body(req, companySchema);
  const company = await prisma.company.create({
    data: { ...data, notes: data.notes || null, ownerId: canDo(user.role, "assign") ? data.ownerId ?? user.id : user.id },
  });
  await audit(user.id, "CREATE", "Company", company.id, `Created company ${company.name}`);
  return { id: company.id };
});
