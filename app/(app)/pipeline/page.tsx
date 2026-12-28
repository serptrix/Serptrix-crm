import { subDays } from "date-fns";
import { requirePage } from "@/lib/session";
import { leadWhere, parseLeadFilters } from "@/lib/lead-filters";
import { prisma } from "@/lib/prisma";
import { plain } from "@/lib/plain";
import { getRates, toUsd } from "@/lib/currency";
import { getLookups } from "@/lib/lookups";
import { PageHeader } from "@/components/shared/page-header";
import { LeadsToolbar } from "@/components/leads/leads-toolbar";
import { KanbanBoard } from "@/components/leads/kanban-board";
import { number } from "@/lib/utils";

export const metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("leads");
  const f = parseLeadFilters(await searchParams);
  delete f.stage;
  const { stages } = await getLookups();
  const since = subDays(new Date(), 30);
  const rows = await prisma.lead.findMany({
    where: { AND: [leadWhere(user, f), { OR: [{ stage: { isWon: false, isLost: false } }, { stageChangedAt: { gte: since } }] }] },
    orderBy: [{ priority: "desc" }, { stageChangedAt: "desc" }],
    take: 800,
    select: {
      id: true, name: true, company: true, budget: true, budgetCurrency: true, priority: true, stageId: true,
      owner: { select: { name: true } },
      service: { select: { name: true } },
      tasks: { where: { status: { not: "DONE" }, deletedAt: null }, orderBy: { dueAt: "asc" }, take: 1, select: { dueAt: true } },
    },
  });
  const rates = await getRates();
  const leads = plain(rows).map(({ tasks, ...l }) => ({ ...l, nextTask: tasks[0] ?? null, budgetUsd: toUsd(l.budget ?? 0, l.budgetCurrency, rates) }));
  const open = leads.filter((l) => !stages.find((s) => s.id === l.stageId)?.isWon && !stages.find((s) => s.id === l.stageId)?.isLost);

  return (
    <>
      <PageHeader title="Pipeline" description={`${number(open.length)} open leads · drag a card to change its stage`} />
      <div className="mb-4">
        <LeadsToolbar mode="kanban" />
      </div>
      <KanbanBoard stages={stages} leads={leads} closedNote="Last 30 days" />
    </>
  );
}
