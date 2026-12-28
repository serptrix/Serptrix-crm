"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Table, TD, TH } from "@/components/ui/table";
import { api, useAction } from "@/lib/client";
import { ago, fmtDateTime } from "@/lib/utils";

export type TrashRow = { key: string; type: string; typeLabel: string; id: string; title: string; subtitle: string | null; deletedAt: string; deletedBy: string | null };

export function TrashTable({ rows, canRestore }: { rows: TrashRow[]; canRestore: boolean }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const { run, pending } = useAction();
  const allOn = rows.length > 0 && sel.size === rows.length;
  const restore = async (items: TrashRow[]) => {
    const res = await run(() => api<{ restored: number }>("/api/trash", { body: { items: items.map((i) => ({ type: i.type, id: i.id })) } }), {
      success: items.length === 1 ? `${items[0].typeLabel} “${items[0].title}” restored` : `${items.length} items restored`,
    });
    if (res) setSel(new Set());
  };
  return (
    <>
      {canRestore && sel.size > 0 && (
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle bg-navy-50 px-4 py-2.5 dark:bg-white/5">
          <span className="text-ui font-semibold text-heading">{sel.size} selected</span>
          <Button size="sm" loading={pending} onClick={() => restore(rows.filter((r) => sel.has(r.key)))}><RotateCcw /> Restore selected</Button>
        </div>
      )}
      <Table>
        <thead>
          <tr>
            {canRestore && (
              <TH className="w-10"><Checkbox aria-label="Select all" checked={allOn} onCheckedChange={(c) => setSel(c ? new Set(rows.map((r) => r.key)) : new Set())} /></TH>
            )}
            <TH>Item</TH><TH className="w-[120px]">Type</TH><TH className="hidden md:table-cell">Deleted</TH><TH className="hidden lg:table-cell">Deleted by</TH><TH className="w-[120px]"><span className="sr-only">Actions</span></TH>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line-subtle last:border-0">
              {canRestore && (
                <TD><Checkbox aria-label={`Select ${r.title}`} checked={sel.has(r.key)} onCheckedChange={(c) => { const n = new Set(sel); if (c) n.add(r.key); else n.delete(r.key); setSel(n); }} /></TD>
              )}
              <TD>
                <span className="block font-medium text-heading">{r.title}</span>
                {r.subtitle && <span className="block text-small text-text-muted">{r.subtitle}</span>}
              </TD>
              <TD><Badge tone="neutral">{r.typeLabel}</Badge></TD>
              <TD className="hidden text-small text-text-muted md:table-cell" title={fmtDateTime(r.deletedAt)}>{ago(r.deletedAt)}</TD>
              <TD className="hidden text-small text-text lg:table-cell">{r.deletedBy ?? "—"}</TD>
              <TD className="text-right">{canRestore && <Button size="sm" variant="secondary" disabled={pending} onClick={() => restore([r])}><RotateCcw /> Restore</Button>}</TD>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
