import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { activityWhere } from "@/lib/activity-filters";
import { csvResponse, toCsv } from "@/lib/csv";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";
import { audit } from "@/lib/audit";
import { contactName } from "@/lib/utils";

export const GET = route({ module: "activities", action: "export" }, async ({ user, req }) => {
  const sp = Object.fromEntries(req.nextUrl.searchParams) as Record<string, string>;
  const { where } = activityWhere(user, sp);
  const rows = await prisma.activity.findMany({
    where,
    orderBy: { occurredAt: "desc" },
    take: 20000,
    include: {
      user: { select: { name: true } },
      lead: { select: { name: true } },
      deal: { select: { title: true } },
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      project: { select: { name: true } },
    },
  });
  const csv = toCsv(
    ["Date", "Time", "Type", "Subject", "Details", "Outcome", "Next step", "Duration (min)", "Lead", "Deal", "Company", "Contact", "Project", "Logged by"],
    rows.map((a) => [
      format(a.occurredAt, "yyyy-MM-dd"), format(a.occurredAt, "HH:mm"), ACTIVITY_TYPE_LABELS[a.type], a.subject, a.body, a.outcome, a.nextStep, a.durationMin,
      a.lead?.name, a.deal?.title, a.company?.name, a.contact ? contactName(a.contact) : "", a.project?.name, a.user?.name,
    ]),
  );
  await audit(user.id, "EXPORT", "Activity", null, `Exported ${rows.length} activities`);
  return csvResponse(`activities-${format(new Date(), "yyyy-MM-dd")}.csv`, csv);
});
