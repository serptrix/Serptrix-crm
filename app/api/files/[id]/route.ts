import path from "path";
import { readFile, unlink } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { forbidden, notFound, route } from "@/lib/api";
import { assertLinksVisible } from "@/lib/related";
import { audit } from "@/lib/audit";
import { canDo } from "@/lib/rbac";

/** Where files uploaded before contents moved into the database still live. */
const legacyPath = (storagePath: string) => path.join(process.cwd(), process.env.UPLOAD_DIR || "uploads", path.basename(storagePath));

export const GET = route({}, async ({ user, params }) => {
  const att = await prisma.attachment.findUnique({ where: { id: params.id } });
  if (!att) throw notFound("File");
  await assertLinksVisible(user, att);
  const stored = await prisma.attachmentContent.findUnique({ where: { attachmentId: att.id } });
  const data = stored?.data ?? (att.storagePath ? await readFile(legacyPath(att.storagePath)).catch(() => null) : null);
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
  if (att.storagePath) await unlink(legacyPath(att.storagePath)).catch(() => undefined);
  await audit(user.id, "DELETE", "Attachment", att.id, `Deleted file ${att.fileName}`);
  return { ok: true };
});
