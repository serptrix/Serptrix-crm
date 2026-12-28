import path from "path";
import { readFile, unlink } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { forbidden, notFound, route } from "@/lib/api";
import { assertLinksVisible } from "@/lib/related";
import { audit } from "@/lib/audit";
import { canDo } from "@/lib/rbac";

const dir = () => path.join(process.cwd(), process.env.UPLOAD_DIR || "uploads");

export const GET = route({}, async ({ user, params }) => {
  const att = await prisma.attachment.findUnique({ where: { id: params.id } });
  if (!att) throw notFound("File");
  await assertLinksVisible(user, att);
  const data = await readFile(path.join(dir(), path.basename(att.storagePath))).catch(() => null);
  if (!data) throw notFound("File");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": att.mimeType,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(att.fileName)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});

export const DELETE = route({}, async ({ user, params }) => {
  const att = await prisma.attachment.findUnique({ where: { id: params.id } });
  if (!att) throw notFound("File");
  await assertLinksVisible(user, att);
  if (att.uploadedById !== user.id && !canDo(user.role, "delete")) throw forbidden("Only the uploader or a manager can delete this file.");
  await prisma.attachment.delete({ where: { id: att.id } });
  await unlink(path.join(dir(), path.basename(att.storagePath))).catch(() => undefined);
  await audit(user.id, "DELETE", "Attachment", att.id, `Deleted file ${att.fileName}`);
  return { ok: true };
});
