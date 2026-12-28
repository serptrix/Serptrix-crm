"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal, Pencil, Trash2, UserPlus, Users, Tag, Flag, ArrowRightLeft, Download, X, Phone, Mail } from "lucide-react";
import type { StageTone, Priority } from "@prisma/client";
import { Table, TD, TH, TR } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Input, NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { StagePill } from "@/components/shared/stage-pill";
import { PriorityBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { Field } from "@/components/shared/field";
import { UserOptions } from "@/components/shared/user-options";
import { useLookups, useMe } from "@/components/layout/app-context";
import { LeadFormDialog, type LeadFormValues } from "./lead-form-dialog";
import { LostReasonDialog } from "./lost-reason-dialog";
import { api, useAction } from "@/lib/client";
import { useQueryParams } from "@/lib/use-query";
import { fmtDate, money, cn, relDay } from "@/lib/utils";

export type LeadRow = {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  country: string | null;
  city: string | null;
  budget: number | null;
  budgetCurrency: string;
  priority: Priority;
  tags: string[];
  notes: string | null;
  createdAt: Date;
  sourceId: string | null;
  serviceId: string | null;
  stageId: string;
  ownerId: string | null;
  lostReason: string | null;
  lostNote: string | null;
  stage: { name: string; tone: StageTone };
  source: { name: string } | null;
  service: { name: string } | null;
  owner: { id: string; name: string } | null;
  nextTask: { dueAt: Date } | null;
};

type Bulk = "assign" | "stage" | "priority" | "tag" | "delete" | null;

export function LeadsTable({ leads, total }: { leads: LeadRow[]; total: number }) {
  const router = useRouter();
  const me = useMe();
  const lookups = useLookups();
  const { get, set } = useQueryParams();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<LeadFormValues | null>(null);
  const [deleting, setDeleting] = useState<LeadRow | null>(null);
  const [bulk, setBulk] = useState<Bulk>(null);
  const [bulkValue, setBulkValue] = useState("");
  const [lostOpen, setLostOpen] = useState(false);

  const sort = get("sort") || "createdAt.desc";
  const [sortField, sortDir] = sort.split(".");
  const toggleSort = (field: string) => set({ sort: sortField === field && sortDir === "desc" ? `${field}.asc` : `${field}.desc` });

  const allChecked = leads.length > 0 && leads.every((l) => selected.has(l.id));
  const someChecked = leads.some((l) => selected.has(l.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(leads.map((l) => l.id)));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ids = [...selected];

  const doBulk = async (action: Exclude<Bulk, null>, extra: Record<string, unknown> = {}) => {
    const res = await run(() => api<{ summary: string }>("/api/leads/bulk", { body: { ids, action, ...extra } }), {});
    if (res) {
      const { toast } = await import("sonner");
      toast.success(res.summary);
      setSelected(new Set());
      setBulk(null);
      setBulkValue("");
      setLostOpen(false);
    }
  };

  const submitBulk = () => {
    if (bulk === "assign") return doBulk("assign", { ownerId: bulkValue || null });
    if (bulk === "priority") return doBulk("priority", { priority: bulkValue });
    if (bulk === "tag") return doBulk("tag", { tag: bulkValue });
    if (bulk === "stage") {
      const stage = lookups.stages.find((s) => s.id === bulkValue);
      if (stage?.isLost) {
        setBulk(null);
        setLostOpen(true);
        return;
      }
      return doBulk("stage", { stageId: bulkValue });
    }
  };

  const SortHead = ({ field, children, className }: { field: string; children: React.ReactNode; className?: string }) => (
    <TH className={className} aria-sort={sortField === field ? (sortDir === "asc" ? "ascending" : "descending") : undefined}>
      <button onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 uppercase hover:text-heading">
        {children}
        {sortField === field ? sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
      </button>
    </TH>
  );

  if (!leads.length) {
    const filtered = ["q", "stage", "source", "service", "owner", "priority", "from", "to", "tag"].some((k) => get(k));
    return (
      <EmptyState
        icon={Users}
        title={filtered ? "No leads match these filters" : "No leads yet"}
        description={filtered ? "Try clearing a filter or searching for something else." : "Add your first lead or import a CSV to get started."}
        action={filtered ? <Button variant="secondary" onClick={() => router.push("/leads")}>Clear filters</Button> : undefined}
      />
    );
  }

  const lostStage = lookups.stages.find((s) => s.isLost);

  return (
    <>
      {selected.size > 0 && (
        <div className="sticky top-16 z-sticky flex flex-wrap items-center gap-2 border-b border-line-subtle bg-navy-900 px-4 py-2.5 text-white">
          <span className="num mr-2 text-ui font-semibold">{selected.size} selected</span>
          {me.can("assign") && <BulkBtn icon={UserPlus} onClick={() => { setBulk("assign"); setBulkValue(""); }}>Assign</BulkBtn>}
          {me.can("bulk") && <BulkBtn icon={ArrowRightLeft} onClick={() => { setBulk("stage"); setBulkValue(lookups.stages[0]?.id ?? ""); }}>Change stage</BulkBtn>}
          {me.can("bulk") && <BulkBtn icon={Flag} onClick={() => { setBulk("priority"); setBulkValue("HIGH"); }}>Priority</BulkBtn>}
          {me.can("bulk") && <BulkBtn icon={Tag} onClick={() => { setBulk("tag"); setBulkValue(""); }}>Add tag</BulkBtn>}
          {me.can("export") && (
            <a href={`/api/leads/export?ids=${ids.join(",")}`} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-small font-semibold hover:bg-white/10">
              <Download className="h-4 w-4" /> Export
            </a>
          )}
          {me.can("delete") && <BulkBtn icon={Trash2} onClick={() => setBulk("delete")} danger>Delete</BulkBtn>}
          <button onClick={() => setSelected(new Set())} className="ml-auto rounded p-1 hover:bg-white/10" aria-label="Clear selection"><X className="h-4 w-4" /></button>
        </div>
      )}
      <Table>
        <thead>
          <tr>
            <TH className="w-10 pr-0">
              <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} aria-label="Select all leads on this page" />
            </TH>
            <SortHead field="name">Lead</SortHead>
            <SortHead field="stage">Stage</SortHead>
            <TH className="hidden md:table-cell">Contact</TH>
            <TH className="hidden lg:table-cell">Source · Service</TH>
            <SortHead field="budget" className="text-right">Budget</SortHead>
            <SortHead field="priority" className="hidden sm:table-cell">Priority</SortHead>
            <SortHead field="owner" className="hidden xl:table-cell">Owner</SortHead>
            <TH className="hidden xl:table-cell">Next follow-up</TH>
            <SortHead field="createdAt" className="hidden sm:table-cell">Created</SortHead>
            <TH className="w-10"><span className="sr-only">Actions</span></TH>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => {
            const overdue = l.nextTask && new Date(l.nextTask.dueAt) < new Date();
            return (
              <TR key={l.id} className={cn(selected.has(l.id) && "!bg-accent-soft/60")}>
                <TD className="pr-0">
                  <Checkbox checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} />
                </TD>
                <TD className="min-w-[180px]">
                  <Link href={`/leads/${l.id}`} className="font-semibold text-heading hover:underline">{l.name}</Link>
                  <p className="truncate text-small text-text-muted">{[l.company, l.city, l.country].filter(Boolean).join(" · ") || "—"}</p>
                  {l.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {l.tags.slice(0, 3).map((t) => (
                        <button key={t} onClick={() => set({ tag: t })} className="rounded-sm bg-navy-50 px-1.5 py-0.5 text-[11px] font-medium text-navy-700 hover:bg-navy-100 dark:bg-white/10 dark:text-navy-200">#{t}</button>
                      ))}
                    </div>
                  )}
                </TD>
                <TD>
                  <StagePill name={l.stage.name} tone={l.stage.tone} />
                  {l.lostReason && <p className="mt-1 max-w-[140px] truncate text-[11px] text-text-muted">{l.lostReason}</p>}
                </TD>
                <TD className="hidden md:table-cell">
                  <div className="grid max-w-[230px] gap-0.5 whitespace-nowrap text-small">
                    {l.email && <a href={`mailto:${l.email}`} className="flex min-w-0 items-center gap-1.5 text-text hover:text-link"><Mail className="h-3.5 w-3.5 shrink-0 text-text-muted" /><span className="truncate">{l.email}</span></a>}
                    {(l.phone || l.whatsapp) && <a href={`tel:${l.phone ?? l.whatsapp}`} className="num flex items-center gap-1.5 text-text hover:text-link"><Phone className="h-3.5 w-3.5 shrink-0 text-text-muted" />{l.phone ?? l.whatsapp}</a>}
                  </div>
                </TD>
                <TD className="hidden lg:table-cell">
                  <p className="text-ui text-text">{l.source?.name ?? "—"}</p>
                  <p className="text-small text-text-muted">{l.service?.name ?? "—"}</p>
                </TD>
                <TD className="num whitespace-nowrap text-right">{l.budget ? money(l.budget, l.budgetCurrency) : <span className="text-text-muted">—</span>}</TD>
                <TD className="hidden sm:table-cell"><PriorityBadge priority={l.priority} /></TD>
                <TD className="hidden xl:table-cell">
                  {l.owner ? (
                    <span className="flex items-center gap-2 whitespace-nowrap"><Avatar name={l.owner.name} size="xs" />{l.owner.name}</span>
                  ) : (
                    <span className="text-text-muted">Unassigned</span>
                  )}
                </TD>
                <TD className={cn("hidden whitespace-nowrap text-small xl:table-cell", overdue ? "font-semibold text-danger-text" : "text-text-muted")}>
                  {l.nextTask ? relDay(l.nextTask.dueAt) : "—"}
                </TD>
                <TD className="num hidden whitespace-nowrap text-small text-text-muted sm:table-cell">{fmtDate(l.createdAt, "d MMM yy")}</TD>
                <TD>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${l.name}`}><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem asChild><Link href={`/leads/${l.id}`}><Users /> Open</Link></DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() =>
                          setEditing({
                            id: l.id, name: l.name, company: l.company, email: l.email, phone: l.phone, whatsapp: l.whatsapp, country: l.country, city: l.city,
                            sourceId: l.sourceId, serviceId: l.serviceId, budget: l.budget, budgetCurrency: l.budgetCurrency as "USD", priority: l.priority,
                            stageId: l.stageId, ownerId: l.ownerId, tags: l.tags, notes: l.notes, lostReason: l.lostReason, lostNote: l.lostNote,
                          })
                        }
                      >
                        <Pencil /> Edit
                      </DropdownMenuItem>
                      {me.can("delete") && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => setDeleting(l)}><Trash2 /> Move to trash</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TD>
              </TR>
            );
          })}
        </tbody>
      </Table>

      <LeadFormDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} lead={editing ?? undefined} />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Move ${deleting?.name} to trash?`}
        description="You can restore it from Trash later."
        confirmLabel="Move to trash"
        loading={pending}
        onConfirm={async () => {
          const ok = await run(() => api(`/api/leads/${deleting!.id}`, { method: "DELETE" }), { success: "Lead moved to trash" });
          if (ok) setDeleting(null);
        }}
      />

      <ConfirmDialog
        open={bulk === "delete"}
        onOpenChange={(o) => !o && setBulk(null)}
        title={`Move ${selected.size} leads to trash?`}
        description="They disappear from lists and reports. You can restore them from Trash."
        confirmLabel={`Move ${selected.size} to trash`}
        loading={pending}
        onConfirm={() => doBulk("delete")}
      />

      <Dialog open={bulk !== null && bulk !== "delete"} onOpenChange={(o) => !o && setBulk(null)}>
        <DialogContent size="sm">
          <DialogHeader title={{ assign: "Assign leads", stage: "Change stage", priority: "Set priority", tag: "Add a tag", delete: "", none: "" }[bulk ?? "none"]} description={`${selected.size} leads selected`} />
          <DialogBody>
            {bulk === "assign" && (
              <Field label="Assign to">
                <NativeSelect value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} autoFocus><UserOptions /></NativeSelect>
              </Field>
            )}
            {bulk === "stage" && (
              <Field label="New stage" hint={bulkValue === lostStage?.id ? "You'll be asked for a lost reason." : undefined}>
                <NativeSelect value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} autoFocus>
                  {lookups.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </NativeSelect>
              </Field>
            )}
            {bulk === "priority" && (
              <Field label="Priority">
                <NativeSelect value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} autoFocus>
                  {["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => <option key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</option>)}
                </NativeSelect>
              </Field>
            )}
            {bulk === "tag" && (
              <Field label="Tag">
                <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder="e.g. webinar-dec" autoFocus />
              </Field>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBulk(null)}>Cancel</Button>
            <Button onClick={submitBulk} loading={pending} disabled={bulk === "tag" && !bulkValue.trim()}>Apply to {selected.size}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LostReasonDialog
        open={lostOpen}
        onOpenChange={setLostOpen}
        count={selected.size}
        onConfirm={(reason) => doBulk("stage", { stageId: lostStage!.id, lostReason: reason })}
      />
      <span className="sr-only" aria-live="polite">{total} leads</span>
    </>
  );
}

function BulkBtn({ icon: Icon, children, onClick, danger }: { icon: typeof Users; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-small font-semibold hover:bg-white/10", danger && "text-[#F97066]")}>
      <Icon className="h-4 w-4" /> {children}
    </button>
  );
}
