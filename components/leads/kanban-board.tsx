"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { CalendarClock, GripVertical } from "lucide-react";
import { toast } from "sonner";
import type { StageTone, Priority } from "@prisma/client";
import { Avatar } from "@/components/ui/avatar";
import { PriorityBadge } from "@/components/shared/badges";
import { LostReasonDialog } from "./lost-reason-dialog";
import { api } from "@/lib/client";
import { STAGE_TONE_CLASSES } from "@/lib/constants";
import { cn, money, number, relDay } from "@/lib/utils";
import { useRouter } from "next/navigation";

export type KanbanLead = {
  id: string;
  name: string;
  company: string | null;
  budget: number | null;
  budgetCurrency: string;
  budgetUsd: number;
  priority: Priority;
  stageId: string;
  owner: { name: string } | null;
  service: { name: string } | null;
  nextTask: { dueAt: Date } | null;
};
type Stage = { id: string; name: string; tone: StageTone; isWon: boolean; isLost: boolean };

export function KanbanBoard({ stages, leads: initial, closedNote }: { stages: Stage[]; leads: KanbanLead[]; closedNote: string }) {
  const router = useRouter();
  const [leads, setLeads] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingLost, setPendingLost] = useState<{ leadId: string; stageId: string } | null>(null);
  useEffect(() => setLeads(initial), [initial]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const byStage = useMemo(() => {
    const m = new Map<string, KanbanLead[]>();
    stages.forEach((s) => m.set(s.id, []));
    leads.forEach((l) => m.get(l.stageId)?.push(l));
    return m;
  }, [leads, stages]);

  const move = async (leadId: string, stageId: string, lostReason?: string, lostNote?: string) => {
    const before = leads;
    const lead = leads.find((l) => l.id === leadId);
    const stage = stages.find((s) => s.id === stageId);
    if (!lead || !stage || lead.stageId === stageId) return;
    setLeads((ls) => ls.map((l) => (l.id === leadId ? { ...l, stageId } : l)));
    try {
      await api(`/api/leads/${leadId}/stage`, { body: { stageId, lostReason, lostNote } });
      toast.success(`${lead.name} moved to ${stage.name}`);
      router.refresh();
    } catch (e) {
      setLeads(before);
      toast.error((e as Error).message);
    }
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const leadId = String(e.active.id);
    const stageId = e.over ? String(e.over.id) : null;
    if (!stageId) return;
    const stage = stages.find((s) => s.id === stageId);
    const lead = leads.find((l) => l.id === leadId);
    if (!stage || !lead || lead.stageId === stageId) return;
    if (stage.isLost) setPendingLost({ leadId, stageId });
    else move(leadId, stageId);
  };

  const active = leads.find((l) => l.id === activeId);

  return (
    <>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-4 sm:-mx-6 sm:px-6">
          {stages.map((s) => {
            const items = byStage.get(s.id) ?? [];
            const total = items.reduce((a, l) => a + l.budgetUsd, 0);
            return <Column key={s.id} stage={s} items={items} total={total} closedNote={s.isWon || s.isLost ? closedNote : undefined} />;
          })}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <Card lead={active} overlay /> : null}</DragOverlay>
      </DndContext>
      <LostReasonDialog
        open={!!pendingLost}
        onOpenChange={(o) => !o && setPendingLost(null)}
        onConfirm={async (reason, note) => {
          if (pendingLost) await move(pendingLost.leadId, pendingLost.stageId, reason, note);
          setPendingLost(null);
        }}
      />
    </>
  );
}

function Column({ stage, items, total, closedNote }: { stage: Stage; items: KanbanLead[]; total: number; closedNote?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const tone = STAGE_TONE_CLASSES[stage.tone];
  return (
    <section
      ref={setNodeRef}
      aria-label={`${stage.name} column`}
      className={cn(
        "flex w-[280px] shrink-0 snap-start flex-col rounded-lg border border-line-subtle bg-surface-muted transition-colors dark:bg-surface/60",
        isOver && "border-brand bg-navy-50 dark:bg-white/5",
      )}
    >
      <header className="sticky top-0 rounded-t-lg border-b border-line-subtle bg-surface px-3 py-3" style={{ boxShadow: `inset 0 3px 0 ${tone.bar}` }}>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-xs font-semibold", tone.pill)}>
            <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
            {stage.name}
          </span>
          <span className="num text-small font-semibold text-text-muted">{number(items.length)}</span>
        </div>
        <p className="num mt-1.5 text-ui font-bold text-heading">{money(total, "USD", { compact: true })}</p>
        {closedNote && <p className="text-[11px] text-text-muted">{closedNote}</p>}
      </header>
      <div className="flex max-h-[calc(100dvh-300px)] min-h-[120px] flex-col gap-2 overflow-y-auto p-2 scrollbar-thin">
        {items.length === 0 && <p className="px-2 py-6 text-center text-small text-text-muted">Drop leads here</p>}
        {items.map((l) => <DraggableCard key={l.id} lead={l} />)}
      </div>
    </section>
  );
}

function DraggableCard({ lead }: { lead: KanbanLead }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn("touch-manipulation", isDragging && "opacity-40")} aria-roledescription="Draggable lead">
      <Card lead={lead} />
    </div>
  );
}

function Card({ lead, overlay }: { lead: KanbanLead; overlay?: boolean }) {
  const overdue = lead.nextTask && new Date(lead.nextTask.dueAt) < new Date();
  return (
    <article className={cn("group cursor-grab rounded-md border border-line-subtle bg-surface p-3 shadow-xs hover:border-line-navy hover:shadow-sm active:cursor-grabbing", overlay && "rotate-2 shadow-lg")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Link href={`/leads/${lead.id}`} className="block truncate font-semibold text-heading hover:underline" onPointerDown={(e) => e.stopPropagation()}>
            {lead.name}
          </Link>
          <p className="truncate text-small text-text-muted">{lead.company ?? lead.service?.name ?? "—"}</p>
        </div>
        <GripVertical className="h-4 w-4 shrink-0 text-text-subtle opacity-0 group-hover:opacity-100" />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="num text-ui font-semibold text-heading">{lead.budget ? money(lead.budget, lead.budgetCurrency, { compact: true }) : "—"}</span>
        <PriorityBadge priority={lead.priority} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line-subtle pt-2">
        <span className={cn("flex items-center gap-1 text-[11px]", overdue ? "font-semibold text-danger-text" : "text-text-muted")}>
          <CalendarClock className="h-3.5 w-3.5" />
          {lead.nextTask ? relDay(lead.nextTask.dueAt) : "No follow-up"}
        </span>
        {lead.owner ? <Avatar name={lead.owner.name} size="xs" /> : <span className="text-[11px] text-text-muted">Unassigned</span>}
      </div>
    </article>
  );
}
