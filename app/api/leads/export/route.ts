import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { csvResponse, toCsv } from "@/lib/csv";
import { leadOrderBy, leadWhere, parseLeadFilters } from "@/lib/lead-filters";

export const GET = route({ module: "leads", action: "export" }, async ({ user, req }) => {
  const sp = req.nextUrl.searchParams;
  const f = parseLeadFilters(sp);
  const ids = sp.get("ids")?.split(",").filter(Boolean);
  const leads = await prisma.lead.findMany({
    where: ids?.length ? { AND: [leadWhere(user, {}), { id: { in: ids } }] } : leadWhere(user, f),
    orderBy: leadOrderBy(f.sort),
    include: { stage: true, source: true, service: true, owner: { select: { name: true, email: true } } },
    take: 20000,
  });
  const csv = toCsv(
    ["Name", "Company", "Email", "Phone", "WhatsApp", "Country", "City", "Source", "Service", "Budget", "Currency", "Priority", "Stage", "Lost reason", "Assigned to", "Tags", "Notes", "Created"],
    leads.map((l) => [
      l.name, l.company, l.email, l.phone, l.whatsapp, l.country, l.city, l.source?.name, l.service?.name,
      l.budget?.toNumber(), l.budgetCurrency, l.priority, l.stage.name, l.lostReason, l.owner?.email, l.tags.join("; "), l.notes,
      l.createdAt.toISOString().slice(0, 10),
    ]),
  );
  await audit(user.id, "EXPORT", "Lead", null, `Exported ${leads.length} leads to CSV`);
  return csvResponse(`serptrix-leads-${new Date().toISOString().slice(0, 10)}.csv`, csv);
});
