import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { resolveRange } from "@/lib/date-range";
import { PageHeader } from "@/components/shared/page-header";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { FilterSelect } from "@/components/shared/filter-select";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { Table, TD, TH } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ChangesToggle } from "@/components/audit/changes-toggle";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Audit log" };

const ACTION_TONE: Record<string, "success" | "info" | "danger" | "warning" | "navy" | "neutral"> = {
  CREATE: "success", UPDATE: "info", DELETE: "danger", RESTORE: "warning", ASSIGN: "navy", CONVERT: "success", IMPORT: "navy", EXPORT: "neutral", LOGIN: "neutral", STAGE: "info",
};
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePage("audit");
  const sp = await searchParams;
  const { from, to, label } = resolveRange(sp, "30d");
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.AuditLogWhereInput = {
    createdAt: { gte: from, lte: to },
    ...(sp.user ? { userId: sp.user } : {}),
    ...(sp.entity ? { entity: sp.entity } : {}),
    ...(sp.action ? { action: sp.action } : {}),
    ...(sp.q ? { summary: { contains: sp.q, mode: "insensitive" as const } } : {}),
  };
  const [rows, total, users, entities, actions] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    prisma.auditLog.count({ where }),
    prisma.user.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);

  return (
    <>
      <PageHeader title="Audit log" description={`Every change made in the CRM, who made it and when · ${label}.`} actions={<DateRangeFilter label={label} fallback="30d" />} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle p-4">
          <SearchInput placeholder="Search descriptions…" className="w-full sm:w-72" />
          <FilterSelect param="user" label="User" options={users.map((u) => ({ value: u.id, label: u.name }))} />
          <FilterSelect param="entity" label="Record" options={entities.map((e) => ({ value: e.entity, label: e.entity }))} />
          <FilterSelect param="action" label="Action" options={actions.map((a) => ({ value: a.action, label: a.action.charAt(0) + a.action.slice(1).toLowerCase() }))} />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No activity matches these filters" description="Try a wider date range or clear the filters." className="py-14" />
        ) : (
          <Table>
            <thead>
              <tr><TH className="w-[170px]">When</TH><TH className="w-[190px]">Who</TH><TH className="w-[110px]">Action</TH><TH className="hidden w-[120px] md:table-cell">Record</TH><TH>What happened</TH></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line-subtle align-top last:border-0">
                  <TD className="num whitespace-nowrap text-small text-text-muted">{fmtDateTime(r.createdAt)}</TD>
                  <TD>
                    <span className="flex items-center gap-2">
                      <Avatar name={r.user?.name ?? "System"} size="xs" />
                      <span className="truncate text-ui font-medium text-heading">{r.user?.name ?? "System"}</span>
                    </span>
                  </TD>
                  <TD><Badge tone={ACTION_TONE[r.action] ?? "neutral"}>{r.action.charAt(0) + r.action.slice(1).toLowerCase()}</Badge></TD>
                  <TD className="hidden text-small text-text md:table-cell">{r.entity}</TD>
                  <TD className="min-w-[240px]">
                    <p className="text-ui text-text">{r.summary}</p>
                    {r.changes && typeof r.changes === "object" && !Array.isArray(r.changes) && <ChangesToggle changes={r.changes as Record<string, unknown>} />}
                  </TD>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} />
      </Card>
    </>
  );
}
