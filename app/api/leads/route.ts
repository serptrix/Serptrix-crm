import { prisma } from "@/lib/prisma";
import { body, forbidden, route } from "@/lib/api";
import { leadSchema } from "@/lib/validators";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";
import { findDuplicates } from "@/lib/leads-server";
import { leadOrderBy, leadWhere, parseLeadFilters } from "@/lib/lead-filters";

export const GET = route({ module: "leads" }, async ({ user, req }) => {
  const f = parseLeadFilters(req.nextUrl.searchParams);
  const leads = await prisma.lead.findMany({
    where: leadWhere(user, f),
    orderBy: leadOrderBy(f.sort),
    take: 100,
    include: { stage: true, owner: { select: { id: true, name: true } } },
  });
  return { leads };
});

export const POST = route({ module: "leads", write: true }, async ({ user, req }) => {
  const data = await body(req, leadSchema);
  if (data.ownerId && data.ownerId !== user.id && !canDo(user.role, "assign")) throw forbidden("You can only add leads for yourself.");
  const stage = await prisma.pipelineStage.findUniqueOrThrow({ where: { id: data.stageId } });
  if (stage.isLost && !data.lostReason) throw forbidden("A lost reason is required.");
  const dups = await findDuplicates(data.email, data.phone ?? data.whatsapp);
  const lead = await prisma.lead.create({
    data: {
      ...data,
      ownerId: canDo(user.role, "assign") ? data.ownerId : user.id,
      whatsapp: data.whatsapp ?? null,
      notes: data.notes || null,
    },
  });
  await prisma.activity.create({ data: { type: "SYSTEM", subject: "Lead created", userId: user.id, leadId: lead.id } });
  await audit(user.id, "CREATE", "Lead", lead.id, `Created lead ${lead.name}`);
  if (lead.ownerId) await notify([lead.ownerId], "LEAD_ASSIGNED", `New lead assigned: ${lead.name}`, { body: lead.company ?? undefined, link: `/leads/${lead.id}`, actorId: user.id });
  return { id: lead.id, duplicate: dups.length ? `${dups.length} existing lead(s) share this email or phone (${dups.map((d) => d.name).join(", ")}).` : undefined };
});
