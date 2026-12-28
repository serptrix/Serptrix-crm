"use client";
import { useState } from "react";
import { CalendarPlus, Pencil, Repeat, ListTodo, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PriorityBadge } from "@/components/shared/badges";
import { TaskFormDialog, type EditableTask, type TaskLinks } from "@/components/tasks/task-form-dialog";
import { api, useAction } from "@/lib/client";
import { TASK_TYPE_LABELS } from "@/lib/constants";
import { cn, relDay } from "@/lib/utils";

export type PanelTask = EditableTask & { assignee: { name: string } | null; completedAt?: Date | null };

export function TasksPanel({ tasks, links, kind = "sales", defaultTitle, addLabel = "Schedule follow-up" }: { tasks: PanelTask[]; links: TaskLinks; kind?: "sales" | "projects"; defaultTitle?: string; addLabel?: string }) {
  const { run } = useAction();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<PanelTask | null>(null);
  const [del, setDel] = useState<PanelTask | null>(null);
  const openTasks = tasks.filter((t) => t.status !== "DONE");
  const done = tasks.filter((t) => t.status === "DONE");

  const toggle = (t: PanelTask) =>
    run(async () => {
      const res = await api<{ nextDue?: string }>(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: t.status === "DONE" ? "TODO" : "DONE" } });
      const { toast } = await import("sonner");
      toast.success(t.status === "DONE" ? "Task reopened" : res.nextDue ? `Done. Next one is due ${relDay(res.nextDue)}` : "Task completed");
    });

  const Row = (t: PanelTask) => {
    const overdue = t.status !== "DONE" && new Date(t.dueAt) < new Date();
    return (
      <li key={t.id} className="flex items-start gap-3 rounded-md border border-line-subtle px-3 py-2.5">
        <Checkbox className="mt-0.5" checked={t.status === "DONE"} onCheckedChange={() => toggle(t)} aria-label={`Mark ${t.title} ${t.status === "DONE" ? "not done" : "done"}`} />
        <div className="min-w-0 flex-1">
          <p className={cn("text-ui font-medium text-heading", t.status === "DONE" && "text-text-muted line-through")}>{t.title}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-text-muted">
            <span className={cn(overdue && "font-semibold text-danger-text")}>{overdue ? "Overdue · " : ""}{relDay(t.dueAt)}</span>
            <span>{TASK_TYPE_LABELS[t.type]}</span>
            {t.recurrence !== "NONE" && <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3" />{t.recurrence.toLowerCase()}</span>}
            {t.assignee && <span className="inline-flex items-center gap-1"><Avatar name={t.assignee.name} size="xs" />{t.assignee.name}</span>}
          </div>
        </div>
        <PriorityBadge priority={t.priority} />
        <Button variant="ghost" size="icon-sm" onClick={() => setEdit(t)} aria-label={`Edit ${t.title}`}><Pencil /></Button>
        <Button variant="ghost" size="icon-sm" onClick={() => setDel(t)} aria-label={`Delete ${t.title}`}><Trash2 /></Button>
      </li>
    );
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-small text-text-muted">{openTasks.length} open · {done.length} done</p>
        <Button size="sm" onClick={() => setOpen(true)}><CalendarPlus /> {addLabel}</Button>
      </div>
      {tasks.length === 0 ? (
        <EmptyState icon={ListTodo} title="No follow-ups scheduled" description="Schedule the next touchpoint so it doesn't slip." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {openTasks.map(Row)}
          {done.length > 0 && <li className="mt-2 text-label uppercase text-text-muted">Completed</li>}
          {done.slice(0, 10).map(Row)}
        </ul>
      )}
      <TaskFormDialog open={open} onOpenChange={setOpen} links={links} kind={kind} defaultTitle={defaultTitle} defaultType={kind === "projects" ? "TODO" : "FOLLOW_UP"} />
      <TaskFormDialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} task={edit} kind={kind} />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete "${del?.title}"?`}
        description="It moves to Trash and can be restored."
        confirmLabel="Delete task"
        onConfirm={async () => {
          const ok = await run(() => api(`/api/tasks/${del!.id}`, { method: "DELETE" }), { success: "Task deleted" });
          if (ok) setDel(null);
        }}
      />
    </div>
  );
}
