"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus, Repeat } from "lucide-react";
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, format, isSameMonth, isToday,
  setHours, startOfDay, startOfMonth, startOfWeek,
} from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { TaskFormDialog } from "./task-form-dialog";
import type { ListTask } from "./task-list";
import { api } from "@/lib/client";
import { useQueryParams } from "@/lib/use-query";
import { cn } from "@/lib/utils";

type Mode = "day" | "week" | "month";
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00–20:00

const TYPE_DOT: Record<ListTask["type"], string> = {
  FOLLOW_UP: "bg-accent",
  CALL: "bg-[#1570EF]",
  EMAIL: "bg-[#444B97]",
  MEETING: "bg-[#079455]",
  TODO: "bg-navy-400",
};

function range(mode: Mode, cursor: Date) {
  if (mode === "day") return { from: startOfDay(cursor), to: endOfDay(cursor) };
  if (mode === "week") return { from: startOfWeek(cursor, { weekStartsOn: 1 }), to: endOfWeek(cursor, { weekStartsOn: 1 }) };
  return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }), to: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }) };
}

export function TaskCalendar({ mine }: { mine: boolean }) {
  const { get, set } = useQueryParams();
  const mode = (["day", "week", "month"].includes(get("cal")) ? get("cal") : "week") as Mode;
  const cursor = useMemo(() => (get("date") ? new Date(`${get("date")}T12:00:00`) : new Date()), [get]);
  const { from, to } = range(mode, cursor);
  const [tasks, setTasks] = useState<ListTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<ListTask | null>(null);
  const [create, setCreate] = useState<Date | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), ...(mine ? { mine: "1" } : {}) });
      const res = await api<{ tasks: ListTask[] }>(`/api/tasks?${qs}`);
      setTasks(res.tasks);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load the calendar.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.getTime(), to.getTime(), mine]);
  useEffect(() => void load(), [load]);

  const go = (dir: -1 | 0 | 1) => {
    const next = dir === 0 ? new Date() : mode === "day" ? addDays(cursor, dir) : mode === "week" ? addWeeks(cursor, dir) : addMonths(cursor, dir);
    set({ date: format(next, "yyyy-MM-dd") }, { replace: true });
  };

  const byDay = useMemo(() => {
    const m = new Map<string, ListTask[]>();
    for (const t of tasks) {
      const k = format(new Date(t.dueAt), "yyyy-MM-dd");
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    return m;
  }, [tasks]);

  const move = async (id: string, day: Date, hour?: number) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const old = new Date(t.dueAt);
    const due = new Date(day);
    due.setHours(hour ?? old.getHours(), hour !== undefined ? 0 : old.getMinutes(), 0, 0);
    if (due.getTime() === old.getTime()) return;
    setTasks((ts) => ts.map((x) => (x.id === id ? { ...x, dueAt: due.toISOString() } : x)));
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { dueAt: due.toISOString() } });
      toast.success(`Moved "${t.title}" to ${format(due, "EEE d MMM, HH:mm")}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't move the task.");
      load();
    }
  };

  const toggle = async (t: ListTask) => {
    try {
      const res = await api<{ nextDue?: string }>(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: t.status === "DONE" ? "TODO" : "DONE" } });
      toast.success(t.status === "DONE" ? "Task reopened" : res.nextDue ? "Done. Next occurrence scheduled" : "Task completed");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update the task.");
    }
  };

  const dropProps = (key: string, day: Date, hour?: number) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDragOver(key); },
    onDragLeave: () => setDragOver((k) => (k === key ? null : k)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDragOver(null); const id = e.dataTransfer.getData("text/task"); if (id) move(id, day, hour); },
  });

  const Chip = ({ t, compact }: { t: ListTask; compact?: boolean }) => {
    const done = t.status === "DONE";
    const overdue = !done && new Date(t.dueAt) < new Date();
    return (
      <div
        draggable={!done}
        onDragStart={(e) => e.dataTransfer.setData("text/task", t.id)}
        onClick={() => setEdit(t)}
        className={cn(
          "group flex min-w-0 cursor-pointer gap-1.5 rounded-sm border px-1.5 py-1 text-left text-xs transition-colors",
          compact ? "items-center" : "flex-wrap items-center",
          done ? "border-line-subtle bg-surface-muted text-text-muted line-through" : overdue ? "border-danger-soft bg-danger-soft text-danger-text" : "border-line-subtle bg-surface text-heading hover:border-line-navy",
        )}
        title={`${format(new Date(t.dueAt), "HH:mm")} · ${t.title}${t.assignee ? ` · ${t.assignee.name}` : ""}`}
      >
        {!compact && (
          <Checkbox
            className="h-3.5 w-3.5"
            checked={done}
            onClick={(e) => e.stopPropagation()}
            onCheckedChange={() => toggle(t)}
            aria-label={`Mark ${t.title} ${done ? "not done" : "done"}`}
          />
        )}
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TYPE_DOT[t.type])} />
        <span className="num shrink-0 text-text-muted">{format(new Date(t.dueAt), "HH:mm")}</span>
        <span className={cn("font-medium", compact ? "truncate" : "line-clamp-2 basis-full")}>{t.title}</span>
        {t.recurrence !== "NONE" && <Repeat className="h-3 w-3 shrink-0 text-text-muted" />}
      </div>
    );
  };

  const title = mode === "day" ? format(cursor, "EEEE d MMMM yyyy") : mode === "week" ? `${format(from, "d MMM")} – ${format(to, "d MMM yyyy")}` : format(cursor, "MMMM yyyy");
  const days = eachDayOfInterval({ start: from, end: to });

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle p-3">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon-sm" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft /></Button>
          <Button variant="secondary" size="sm" onClick={() => go(0)}>Today</Button>
          <Button variant="secondary" size="icon-sm" onClick={() => go(1)} aria-label="Next"><ChevronRight /></Button>
        </div>
        <h2 className="font-heading text-h4 text-heading">{title}</h2>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-text-muted" />}
        <div className="ml-auto inline-flex rounded-md border border-line-strong p-0.5" role="tablist" aria-label="Calendar view">
          {(["day", "week", "month"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => set({ cal: m }, { replace: true })}
              className={cn("h-8 rounded-sm px-3 text-small font-semibold capitalize", mode === m ? "bg-navy-900 text-white dark:bg-navy-200 dark:text-navy-900" : "text-text-muted hover:text-heading")}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {mode === "month" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-[repeat(7,minmax(0,1fr))]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="border-b border-line-subtle px-2 py-2 text-label uppercase text-text-muted">{d}</div>
            ))}
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const list = byDay.get(key) ?? [];
              return (
                <div
                  key={key}
                  {...dropProps(key, day)}
                  onDoubleClick={() => setCreate(setHours(day, 10))}
                  className={cn(
                    "group/day min-h-[118px] border-b border-r border-line-subtle p-1.5 [&:nth-child(7n)]:border-r-0",
                    !isSameMonth(day, cursor) && "bg-surface-muted",
                    dragOver === key && "bg-accent-soft",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <button
                      onClick={() => set({ cal: "day", date: key }, { replace: true })}
                      className={cn("num grid h-6 min-w-[24px] place-items-center rounded-full px-1 text-small font-semibold", isToday(day) ? "bg-accent text-accent-foreground" : isSameMonth(day, cursor) ? "text-heading hover:bg-navy-50 dark:hover:bg-white/10" : "text-text-subtle")}
                    >
                      {format(day, "d")}
                    </button>
                    <button onClick={() => setCreate(setHours(day, 10))} className="rounded-sm p-0.5 text-text-muted opacity-0 hover:bg-navy-50 group-hover/day:opacity-100 dark:hover:bg-white/10" aria-label={`Add task on ${format(day, "d MMM")}`}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
                    {list.slice(0, 3).map((t) => <Chip key={t.id} t={t} compact />)}
                    {list.length > 3 && (
                      <button onClick={() => set({ cal: "day", date: key }, { replace: true })} className="px-1 text-left text-xs font-semibold text-link hover:underline">+{list.length - 3} more</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === "week" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[980px] grid-cols-[repeat(7,minmax(0,1fr))]">
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const list = byDay.get(key) ?? [];
              return (
                <div key={key} {...dropProps(key, day)} className={cn("flex min-h-[460px] flex-col border-r border-line-subtle last:border-r-0", dragOver === key && "bg-accent-soft")}>
                  <button
                    onClick={() => set({ cal: "day", date: key }, { replace: true })}
                    className={cn("flex items-baseline gap-1.5 border-b border-line-subtle px-2 py-2 text-left hover:bg-navy-50/60 dark:hover:bg-white/5", isToday(day) && "bg-accent-soft")}
                  >
                    <span className="text-label uppercase text-text-muted">{format(day, "EEE")}</span>
                    <span className="num font-heading text-h4 text-heading">{format(day, "d")}</span>
                    <span className="num ml-auto text-xs text-text-muted">{list.length || ""}</span>
                  </button>
                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-1 p-1.5">
                    {list.map((t) => <Chip key={t.id} t={t} />)}
                    <button onClick={() => setCreate(setHours(day, 10))} className="flex items-center gap-1 rounded-sm px-1.5 py-1 text-xs text-text-muted hover:bg-navy-50 hover:text-heading dark:hover:bg-white/5"><Plus className="h-3 w-3" /> Add</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === "day" && (
        <div className="grid">
          {(() => {
            const list = byDay.get(format(cursor, "yyyy-MM-dd")) ?? [];
            const early = list.filter((t) => new Date(t.dueAt).getHours() < HOURS[0]);
            const late = list.filter((t) => new Date(t.dueAt).getHours() > HOURS[HOURS.length - 1]);
            const slot = (label: string, items: ListTask[], hour?: number) => {
              const key = `h-${label}`;
              return (
                <div key={key} {...dropProps(key, cursor, hour)} className={cn("grid grid-cols-[64px_minmax(0,1fr)] border-b border-line-subtle last:border-b-0", dragOver === key && "bg-accent-soft")}>
                  <div className="num border-r border-line-subtle px-2 py-2 text-right text-small text-text-muted">{label}</div>
                  <div className="flex min-h-[52px] flex-wrap content-start items-start gap-1.5 p-1.5">
                    {items.map((t) => <div key={t.id} className="w-full sm:w-[calc(50%-3px)] xl:w-[calc(33.33%-4px)]"><Chip t={t} /></div>)}
                    {hour !== undefined && (
                      <button onClick={() => setCreate(setHours(startOfDay(cursor), hour))} className="ml-auto self-center rounded-sm p-1 text-text-subtle hover:bg-navy-50 hover:text-heading dark:hover:bg-white/5" aria-label={`Add task at ${label}`}><Plus className="h-3.5 w-3.5" /></button>
                    )}
                  </div>
                </div>
              );
            };
            return (
              <>
                {early.length > 0 && slot("Earlier", early)}
                {HOURS.map((h) => slot(`${String(h).padStart(2, "0")}:00`, list.filter((t) => new Date(t.dueAt).getHours() === h), h))}
                {late.length > 0 && slot("Later", late)}
              </>
            );
          })()}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-subtle px-3 py-2 text-xs text-text-muted">
        {Object.entries({ FOLLOW_UP: "Follow-up", CALL: "Call", EMAIL: "Email", MEETING: "Meeting", TODO: "To-do" }).map(([k, l]) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", TYPE_DOT[k as ListTask["type"]])} />{l}</span>
        ))}
        <span className="ml-auto hidden sm:inline">Drag a task to another {mode === "day" ? "hour" : "day"} to reschedule it.</span>
      </div>

      <TaskFormDialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} task={edit} kind="all" onSaved={load} />
      <TaskFormDialog open={!!create} onOpenChange={(o) => !o && setCreate(null)} kind="all" defaultType="TODO" defaultDue={create ?? undefined} onSaved={load} />
    </Card>
  );
}

