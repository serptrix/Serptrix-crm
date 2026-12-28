"use client";
import { useState } from "react";
import { Flag, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { useMe } from "@/components/layout/app-context";
import { api, useAction } from "@/lib/client";
import { cn, fmtDate } from "@/lib/utils";

export type PanelMilestone = { id: string; title: string; dueDate: Date | string | null; completed: boolean; completedAt: Date | string | null; taskCount: number; doneCount: number };

export function MilestonesPanel({ projectId, milestones }: { projectId: string; milestones: PanelMilestone[] }) {
  const me = useMe();
  const write = me.write("projects");
  const { run, pending } = useAction();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [del, setDel] = useState<PanelMilestone | null>(null);
  const now = new Date();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError("Give the milestone a name");
    setError(null);
    const ok = await run(() => api(`/api/projects/${projectId}/milestones`, { body: { title: title.trim(), dueDate: due || null } }), { success: "Milestone added" });
    if (ok) { setTitle(""); setDue(""); }
  };

  return (
    <div>
      {milestones.length === 0 ? (
        <EmptyState icon={Flag} title="No milestones yet" description="Break delivery into checkpoints. Progress is calculated from completed milestones." className="py-6" />
      ) : (
        <ol className="relative grid gap-2">
          {milestones.map((m) => {
            const late = !m.completed && m.dueDate && new Date(m.dueDate) < now;
            return (
              <li key={m.id} className={cn("flex items-center gap-3 rounded-md border border-line-subtle px-3 py-2.5", m.completed && "bg-surface-muted")}>
                <Checkbox
                  checked={m.completed}
                  disabled={!write}
                  onCheckedChange={(v) => run(() => api(`/api/milestones/${m.id}`, { method: "PATCH", body: { completed: !!v } }), { success: v ? `Completed "${m.title}"` : `Reopened "${m.title}"` })}
                  aria-label={`Mark ${m.title} ${m.completed ? "not complete" : "complete"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-ui font-medium text-heading", m.completed && "text-text-muted line-through")}>{m.title}</p>
                  <p className="text-small text-text-muted">
                    {m.completed ? `Completed ${fmtDate(m.completedAt)}` : m.dueDate ? <span className={cn(late && "font-semibold text-danger-text")}>{late ? "Overdue · " : "Due "}{fmtDate(m.dueDate)}</span> : "No due date"}
                    {m.taskCount > 0 && <span> · {m.doneCount}/{m.taskCount} tasks</span>}
                  </p>
                </div>
                {write && <Button variant="ghost" size="icon-sm" onClick={() => setDel(m)} aria-label={`Remove ${m.title}`}><Trash2 /></Button>}
              </li>
            );
          })}
        </ol>
      )}
      {write && (
        <form onSubmit={add} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_160px_auto]" noValidate>
          <div>
            <Input placeholder="New milestone, e.g. Design sign-off" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!error} aria-label="Milestone title" />
            {error && <p className="mt-1 text-small text-danger-text">{error}</p>}
          </div>
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Milestone due date" />
          <Button type="submit" variant="secondary" loading={pending}><Plus /> Add</Button>
        </form>
      )}
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Remove "${del?.title}"?`}
        description="Tasks linked to it stay on the project. This can't be undone."
        confirmLabel="Remove milestone"
        loading={pending}
        onConfirm={async () => {
          if (!del) return;
          await run(() => api(`/api/milestones/${del.id}`, { method: "DELETE" }), { success: "Milestone removed" });
          setDel(null);
        }}
      />
    </div>
  );
}
