"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ListTodo, Pencil, Repeat, Trash2, BellRing, Target, Handshake, FolderKanban, Building2, UserRound } from "lucide-react";
import { endOfWeek, isToday, isTomorrow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PriorityBadge, TaskStatusBadge } from "@/components/shared/badges";
import { TaskFormDialog, type EditableTask } from "./task-form-dialog";
import { api, useAction } from "@/lib/client";
import { TASK_TYPE_LABELS } from "@/lib/constants";
import { cn, contactName, fmtDateTime, relDay } from "@/lib/utils";

export type ListTask = EditableTask & {
  completedAt?: Date | string | null;
  assignee: { id: string; name: string } | null;
  lead?: { id: string; name: string } | null;
  deal?: { id: string; title: string } | null;
  project?: { id: string; name: string } | null;
  company?: { id: string; name: string } | null;
  contact?: { id: string; firstName: string; lastName: string | null } | null;
};

function related(t: ListTask) {
  if (t.lead) return { href: `/leads/${t.lead.id}`, label: t.lead.name, icon: Target };
  if (t.deal) return { href: `/deals/${t.deal.id}`, label: t.deal.title, icon: Handshake };
  if (t.project) return { href: `/projects/${t.project.id}`, label: t.project.name, icon: FolderKanban };
  if (t.company) return { href: `/companies/${t.company.id}`, label: t.company.name, icon: Building2 };
  if (t.contact) return { href: `/contacts/${t.contact.id}`, label: contactName(t.contact), icon: UserRound };
  return null;
}

function bucket(t: ListTask, now: Date) {
  const due = new Date(t.dueAt);
  if (t.status === "DONE") return "Completed";
  if (due < now) return "Overdue";
  if (isToday(due)) return "Today";
  if (isTomorrow(due)) return "Tomorrow";
  if (due <= endOfWeek(now, { weekStartsOn: 1 })) return "Later this week";
  return "Upcoming";
}
const ORDER = ["Overdue", "Today", "Tomorrow", "Later this week", "Upcoming", "Completed"];

export function TaskList({ tasks, grouped = true }: { tasks: ListTask[]; grouped?: boolean }) {
  const { run, pending } = useAction();
  const sp = useSearchParams();
  const highlight = sp.get("task");
  const [edit, setEdit] = useState<ListTask | null>(null);
  const [del, setDel] = useState<ListTask | null>(null);
  const [now] = useState(() => new Date());

  useEffect(() => {
    if (highlight) document.getElementById(`task-${highlight}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlight]);

  const groups = useMemo(() => {
    if (!grouped) return [["", tasks] as const];
    const m = new Map<string, ListTask[]>();
    for (const t of tasks) {
      const b = bucket(t, now);
      m.set(b, [...(m.get(b) ?? []), t]);
    }
    return ORDER.filter((k) => m.has(k)).map((k) => [k, m.get(k)!] as const);
  }, [tasks, grouped, now]);

  const toggle = (t: ListTask) =>
    run(async () => {
      const res = await api<{ nextDue?: string }>(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: t.status === "DONE" ? "TODO" : "DONE" } });
      const { toast } = await import("sonner");
      toast.success(t.status === "DONE" ? "Task reopened" : res.nextDue ? `Done. Next occurrence due ${relDay(res.nextDue)}` : "Task completed");
    });

  if (!tasks.length) return <EmptyState icon={ListTodo} title="Nothing here" description="No tasks match these filters. Enjoy the calm, or schedule the next follow-up." />;

  return (
    <div className="grid grid-cols-1 gap-6">
      {groups.map(([label, list]) => (
        <section key={label}>
          {label && (
            <h2 className={cn("mb-2 flex items-center gap-2 text-label uppercase", label === "Overdue" ? "text-danger-text" : "text-text-muted")}>
              {label} <span className="num rounded-full bg-surface-muted px-1.5 text-[11px] text-text-muted">{list.length}</span>
            </h2>
          )}
          <ul className="grid grid-cols-1 gap-2">
            {list.map((t) => {
              const overdue = t.status !== "DONE" && new Date(t.dueAt) < now;
              const rel = related(t);
              return (
                <li
                  id={`task-${t.id}`}
                  key={t.id}
                  className={cn(
                    "flex items-start gap-3 rounded-md border bg-surface px-3 py-3 transition-colors",
                    overdue ? "border-line-subtle border-l-[3px] border-l-danger" : "border-line-subtle",
                    highlight === t.id && "ring-2 ring-accent",
                  )}
                >
                  <Checkbox className="mt-0.5" checked={t.status === "DONE"} onCheckedChange={() => toggle(t)} aria-label={`Mark ${t.title} ${t.status === "DONE" ? "not done" : "done"}`} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("break-words text-ui font-medium text-heading", t.status === "DONE" && "text-text-muted line-through")}>{t.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-text-muted">
                      <span className={cn("num", overdue && "font-semibold text-danger-text")} title={fmtDateTime(t.dueAt)}>{overdue ? "Overdue · " : ""}{relDay(t.dueAt)}</span>
                      <span>{TASK_TYPE_LABELS[t.type]}</span>
                      {t.recurrence !== "NONE" && <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3" />{t.recurrence.toLowerCase()}</span>}
                      {t.reminderAt && t.status !== "DONE" && <span className="inline-flex items-center gap-1"><BellRing className="h-3 w-3" />reminder</span>}
                      {rel && (
                        <Link href={rel.href} className="inline-flex max-w-[260px] items-center gap-1 text-link hover:underline">
                          <rel.icon className="h-3 w-3 shrink-0" /><span className="truncate">{rel.label}</span>
                        </Link>
                      )}
                      {t.assignee && <span className="inline-flex items-center gap-1"><Avatar name={t.assignee.name} size="xs" />{t.assignee.name}</span>}
                    </div>
                    {t.description && <p className="mt-1 line-clamp-2 text-small text-text">{t.description}</p>}
                  </div>
                  <div className="hidden items-center gap-2 sm:flex">
                    {t.status === "IN_PROGRESS" && <TaskStatusBadge status={t.status} />}
                    <PriorityBadge priority={t.priority} />
                  </div>
                  <Button variant="ghost" size="icon-sm" onClick={() => setEdit(t)} aria-label={`Edit ${t.title}`}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setDel(t)} aria-label={`Delete ${t.title}`}><Trash2 /></Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <TaskFormDialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} task={edit} kind="all" />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete "${del?.title}"?`}
        description="The task moves to Trash and can be restored by an admin."
        confirmLabel="Delete task"
        loading={pending}
        onConfirm={async () => {
          if (!del) return;
          const ok = await run(() => api(`/api/tasks/${del.id}`, { method: "DELETE" }), { success: "Task deleted" });
          if (ok !== undefined) setDel(null);
        }}
      />
    </div>
  );
}

