import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { canDo } from "@/lib/rbac";
import { listTrash, TRASH_LABELS, TRASH_TYPES, type TrashType } from "@/lib/trash-server";
import { PageHeader } from "@/components/shared/page-header";
import { FilterSelect } from "@/components/shared/filter-select";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { TrashTable, type TrashRow } from "@/components/trash/trash-table";

export const metadata = { title: "Trash" };

export default async function TrashPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await requirePage("trash");
  const sp = await searchParams;
  const type = (TRASH_TYPES as readonly string[]).includes(sp.type ?? "") ? (sp.type as TrashType) : undefined;
  const items = await listTrash(user, type);
  const logs = items.length
    ? await prisma.auditLog.findMany({
        where: { action: "DELETE", entityId: { in: items.map((i) => i.id) } },
        orderBy: { createdAt: "desc" },
        select: { entityId: true, entity: true, user: { select: { name: true } } },
      })
    : [];
  const rows: TrashRow[] = items.map((i) => ({
    key: `${i.type}:${i.id}`,
    type: i.type,
    typeLabel: TRASH_LABELS[i.type].one,
    id: i.id,
    title: i.title,
    subtitle: i.subtitle,
    deletedAt: i.deletedAt.toISOString(),
    deletedBy: logs.find((l) => l.entityId === i.id && l.entity === TRASH_LABELS[i.type].entity)?.user?.name ?? null,
  }));
  return (
    <>
      <PageHeader title="Trash" description="Deleted records stay here so you can bring them back. Restoring puts them back exactly as they were." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle p-4">
          <FilterSelect param="type" label="Type" options={TRASH_TYPES.map((t) => ({ value: t, label: TRASH_LABELS[t].many }))} />
          <span className="ml-auto text-small text-text-muted">{rows.length} item{rows.length === 1 ? "" : "s"}</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={Trash2} title="Trash is empty" description="Anything you delete from leads, deals, companies, contacts, tasks, proposals, projects or invoices shows up here." className="py-14" />
        ) : (
          <TrashTable rows={rows} canRestore={canDo(user.role, "restore")} />
        )}
      </Card>
    </>
  );
}
