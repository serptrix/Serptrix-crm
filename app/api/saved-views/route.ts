import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { savedViewSchema } from "@/lib/validators";

export const GET = route({}, async ({ user, req }) => {
  const module = req.nextUrl.searchParams.get("module") ?? "leads";
  const views = await prisma.savedView.findMany({
    where: { module, OR: [{ userId: user.id }, { shared: true }] },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { name: true } } },
  });
  return { views };
});

export const POST = route({}, async ({ user, req }) => {
  const data = await body(req, savedViewSchema);
  const module = req.nextUrl.searchParams.get("module") ?? "leads";
  const view = await prisma.savedView.create({ data: { ...data, module, userId: user.id } });
  return { view };
});
