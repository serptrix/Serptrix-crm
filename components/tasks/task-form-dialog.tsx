"use client";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addHours, setHours, setMinutes, startOfTomorrow } from "date-fns";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { UserOptions } from "@/components/shared/user-options";
import { useMe } from "@/components/layout/app-context";
import { api, useAction } from "@/lib/client";
import { toInputDateTime, toInputDate } from "@/lib/utils";
import { TASK_TYPE_LABELS } from "@/lib/constants";

const formSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  description: z.string().optional(),
  type: z.enum(["FOLLOW_UP", "CALL", "EMAIL", "MEETING", "TODO"]),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  dueAt: z.string().min(1, "Pick a due date and time"),
  reminder: z.string(),
  recurrence: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]),
  recurrenceEnd: z.string().optional(),
  assigneeId: z.string().optional(),
});
type FormValues = z.infer<typeof formSchema>;

export type TaskLinks = { leadId?: string; dealId?: string; companyId?: string; contactId?: string; projectId?: string; milestoneId?: string };
export type EditableTask = {
  id: string;
  title: string;
  description?: string | null;
  type: FormValues["type"];
  status: FormValues["status"];
  priority: FormValues["priority"];
  dueAt: Date | string;
  reminderAt?: Date | string | null;
  recurrence: FormValues["recurrence"];
  recurrenceEnd?: Date | string | null;
  assigneeId?: string | null;
} & Partial<Record<keyof TaskLinks, string | null>>;

const REMINDERS = [
  ["none", "No reminder"],
  ["0", "At due time"],
  ["15", "15 minutes before"],
  ["60", "1 hour before"],
  ["1440", "1 day before"],
] as const;

export function TaskFormDialog({
  open, onOpenChange, task, links, defaultTitle, defaultType = "FOLLOW_UP", kind = "sales", defaultDue, onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  task?: EditableTask | null;
  links?: TaskLinks;
  defaultTitle?: string;
  defaultType?: FormValues["type"];
  kind?: "sales" | "projects" | "all";
  defaultDue?: Date;
  onSaved?: () => void;
}) {
  const me = useMe();
  const { run } = useAction();
  const editing = !!task;
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema) });
  const { register, handleSubmit, reset, formState, watch } = form;

  useEffect(() => {
    if (!open) return;
    const due = task ? new Date(task.dueAt) : defaultDue ?? setMinutes(setHours(startOfTomorrow(), 11), 0);
    const reminderMins = task?.reminderAt ? Math.round((new Date(task.dueAt).getTime() - new Date(task.reminderAt).getTime()) / 60000) : task ? null : 60;
    reset({
      title: task?.title ?? defaultTitle ?? "",
      description: task?.description ?? "",
      type: task?.type ?? defaultType,
      status: task?.status ?? "TODO",
      priority: task?.priority ?? "MEDIUM",
      dueAt: toInputDateTime(due),
      reminder: reminderMins === null ? "none" : REMINDERS.some(([v]) => v === String(reminderMins)) ? String(reminderMins) : "60",
      recurrence: task?.recurrence ?? "NONE",
      recurrenceEnd: toInputDate(task?.recurrenceEnd),
      assigneeId: task?.assigneeId ?? me.id,
    });
  }, [open, task, defaultTitle, defaultType, defaultDue, reset, me.id]);

  const recurrence = watch("recurrence");

  const onSubmit = handleSubmit(async (v) => {
    const dueAt = new Date(v.dueAt);
    const payload = {
      title: v.title,
      description: v.description || null,
      type: v.type,
      status: v.status,
      priority: v.priority,
      dueAt: dueAt.toISOString(),
      reminderAt: v.reminder === "none" ? null : addHours(dueAt, -Number(v.reminder) / 60).toISOString(),
      recurrence: v.recurrence,
      recurrenceEnd: v.recurrence !== "NONE" && v.recurrenceEnd ? v.recurrenceEnd : null,
      assigneeId: v.assigneeId || null,
      leadId: task?.leadId ?? links?.leadId ?? null,
      dealId: task?.dealId ?? links?.dealId ?? null,
      companyId: task?.companyId ?? links?.companyId ?? null,
      contactId: task?.contactId ?? links?.contactId ?? null,
      projectId: task?.projectId ?? links?.projectId ?? null,
      milestoneId: task?.milestoneId ?? links?.milestoneId ?? null,
    };
    const ok = await run(() => api(editing ? `/api/tasks/${task!.id}` : "/api/tasks", { method: editing ? "PATCH" : "POST", body: payload }), {
      success: editing ? "Task updated" : v.type === "FOLLOW_UP" ? "Follow-up scheduled" : "Task created",
    });
    if (ok) {
      onOpenChange(false);
      onSaved?.();
    }
  });

  const canAssignOthers = me.can("assign") || me.role === "PROJECT_MANAGER";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title={editing ? "Edit task" : defaultType === "FOLLOW_UP" ? "Schedule follow-up" : "New task"} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Title" required error={formState.errors.title?.message} className="sm:col-span-2">
              <Input autoFocus placeholder="e.g. Call back about the proposal" aria-invalid={!!formState.errors.title} {...register("title")} />
            </Field>
            <Field label="Type">
              <NativeSelect {...register("type")}>
                {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Priority">
              <NativeSelect {...register("priority")}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </NativeSelect>
            </Field>
            <Field label="Due" required error={formState.errors.dueAt?.message}>
              <Input type="datetime-local" aria-invalid={!!formState.errors.dueAt} {...register("dueAt")} />
            </Field>
            <Field label="Reminder">
              <NativeSelect {...register("reminder")}>
                {REMINDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Repeat">
              <NativeSelect {...register("recurrence")}>
                <option value="NONE">Does not repeat</option>
                <option value="DAILY">Every day</option>
                <option value="WEEKLY">Every week</option>
                <option value="MONTHLY">Every month</option>
              </NativeSelect>
            </Field>
            {recurrence !== "NONE" ? (
              <Field label="Repeat until" hint="Leave blank to repeat with no end date.">
                <Input type="date" {...register("recurrenceEnd")} />
              </Field>
            ) : (
              <Field label="Status">
                <NativeSelect {...register("status")}>
                  <option value="TODO">To do</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="DONE">Done</option>
                </NativeSelect>
              </Field>
            )}
            <Field label="Assigned to" className="sm:col-span-2">
              <NativeSelect {...register("assigneeId")} disabled={!canAssignOthers}>
                <UserOptions kind={canAssignOthers && kind !== "sales" ? "all" : kind} empty={false} />
              </NativeSelect>
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={3} placeholder="Optional details" {...register("description")} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{editing ? "Save task" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
