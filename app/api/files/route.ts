import { prisma } from "@/lib/prisma";
import { badRequest, route } from "@/lib/api";
import { assertLinksVisible } from "@/lib/related";
import { audit } from "@/lib/audit";
import { MAX_FILE_BYTES, MAX_FILE_MB } from "@/lib/files";

const BLOCKED = /\.(exe|bat|cmd|sh|ps1|msi|dll|js|vbs|scr)$/i;

export const POST = route({}, async ({ user, req }) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Choose a file to upload.");
  if (file.size > MAX_FILE_BYTES) throw badRequest(`Files can be up to ${MAX_FILE_MB} MB.`);
  if (BLOCKED.test(file.name)) throw badRequest("That file type isn't allowed.");
  const links = {
    leadId: (form.get("leadId") as string) || null,
    dealId: (form.get("dealId") as string) || null,
    companyId: (form.get("companyId") as string) || null,
    projectId: (form.get("projectId") as string) || null,
  };
  if (!Object.values(links).some(Boolean)) throw badRequest("Attach the file to a record.");
  await assertLinksVisible(user, links);
  const data = new Uint8Array(await file.arrayBuffer());
  const att = await prisma.attachment.create({
    data: { fileName: file.name.slice(0, 200), mimeType: file.type || "application/octet-stream", size: file.size, uploadedById: user.id, ...links, content: { create: { data } } },
  });
  await prisma.activity.create({ data: { type: "FILE", subject: `Uploaded ${att.fileName}`, userId: user.id, leadId: links.leadId, dealId: links.dealId, companyId: links.companyId, projectId: links.projectId } });
  await audit(user.id, "CREATE", "Attachment", att.id, `Uploaded ${att.fileName}`);
  return { id: att.id };
});
