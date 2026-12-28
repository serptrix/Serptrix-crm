import { prisma } from "@/lib/prisma";
import { forbidden, route } from "@/lib/api";

export const DELETE = route({}, async ({ user, params }) => {
  const view = await prisma.savedView.findUniqueOrThrow({ where: { id: params.id } });
  if (view.userId !== user.id && user.role !== "ADMIN") throw forbidden("Only the person who saved this view can delete it.");
  await prisma.savedView.delete({ where: { id: view.id } });
  return { ok: true };
});
