import { requirePage } from "@/lib/session";
import { leadOrderBy, leadWhere, parseLeadFilters } from "@/lib/lead-filters";
import { listLeads } from "@/lib/leads-query";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { LeadsToolbar } from "@/components/leads/leads-toolbar";
import { LeadsTable } from "@/components/leads/leads-table";
import { Pagination } from "@/components/shared/pagination";
import { number } from "@/lib/utils";

export const metadata = { title: "Leads" };
const PAGE_SIZE = 50;

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("leads");
  const f = parseLeadFilters(await searchParams);
  const page = Math.max(1, Number(f.page) || 1);
  const { leads, total } = await listLeads(leadWhere(user, f), leadOrderBy(f.sort), (page - 1) * PAGE_SIZE, PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Leads"
        description={`${number(total)} ${total === 1 ? "lead" : "leads"}${user.role === "SALES_EXECUTIVE" ? " assigned to you" : ""}`}
      />
      <div className="mb-4">
        <LeadsToolbar mode="table" />
      </div>
      <Card className="overflow-hidden">
        <LeadsTable leads={leads} total={total} />
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} />
      </Card>
    </>
  );
}
