import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { contactSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { canDo } from "@/lib/rbac";
import { assertLinksVisible } from "@/lib/related";

export const POST = route({ module: "contacts", write: true }, async ({ user, req }) => {
  const data = await body(req, contactSchema);
  await assertLinksVisible(user, { companyId: data.companyId });
  const c = await prisma.contact.create({
    data: { ...data, notes: data.notes || null, ownerId: canDo(user.role, "assign") ? data.ownerId ?? user.id : user.id },
  });
  await audit(user.id, "CREATE", "Contact", c.id, `Created contact ${c.firstName} ${c.lastName ?? ""}`.trim());
  return { id: c.id };
});
