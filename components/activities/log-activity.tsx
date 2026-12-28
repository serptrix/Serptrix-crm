"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Phone, Mail, MessageCircle, CalendarDays, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { api, useAction } from "@/lib/client";
import { ACTIVITY_OUTCOMES } from "@/lib/constants";
import { cn, toInputDateTime } from "@/lib/utils";

const TYPES = [
  { value: "CALL", label: "Call", icon: Phone },
  { value: "EMAIL", label: "Email", icon: Mail },
  { value: "WHATSAPP", label: "WhatsApp", icon: MessageCircle },
  { value: "MEETING", label: "Meeting", icon: CalendarDays },
  { value: "NOTE", label: "Note", icon: StickyNote },
] as const;
type T = (typeof TYPES)[number]["value"];

const schema = z.object({
  subject: z.string().trim().min(2, "Add a short subject"),
  body: z.string().optional(),
  outcome: z.string().optional(),
  nextStep: z.string().optional(),
  durationMin: z.string().optional(),
  occurredAt: z.string().optional(),
  followUpAt: z.string().optional(),
});
type V = z.infer<typeof schema>;

const DEFAULT_SUBJECT: Record<T, string> = { CALL: "Call", EMAIL: "Email sent", WHATSAPP: "WhatsApp message", MEETING: "Meeting", NOTE: "Note" };

export function LogActivity({
  links,
  initialType = "CALL",
  onDone,
  compact,
}: {
  links: { leadId?: string; dealId?: string; companyId?: string; contactId?: string; projectId?: string };
  initialType?: T;
  onDone?: () => void;
  compact?: boolean;
}) {
  const [type, setType] = useState<T>(initialType);
  const [schedule, setSchedule] = useState(false);
  const { run, pending } = useAction();
  const { register, handleSubmit, reset, formState } = useForm<V>({
    resolver: zodResolver(schema),
    defaultValues: { subject: DEFAULT_SUBJECT[initialType], occurredAt: toInputDateTime(new Date()) },
  });

  const pickType = (t: T) => {
    setType(t);
    reset({ subject: DEFAULT_SUBJECT[t], occurredAt: toInputDateTime(new Date()) });
  };

  const onSubmit = handleSubmit(async (v) => {
    const res = await run(
      () =>
        api<{ message: string }>("/api/activities", {
          body: {
            type,
            subject: v.subject,
            body: v.body || null,
            outcome: type === "NOTE" ? null : v.outcome || null,
            nextStep: type === "NOTE" ? null : v.nextStep || null,
            durationMin: v.durationMin || null,
            occurredAt: v.occurredAt ? new Date(v.occurredAt).toISOString() : null,
            followUpAt: schedule && v.followUpAt ? new Date(v.followUpAt).toISOString() : null,
            ...links,
          },
        }),
      {},
    );
    if (res) {
      const { toast } = await import("sonner");
      toast.success(res.message);
      reset({ subject: DEFAULT_SUBJECT[type], occurredAt: toInputDateTime(new Date()) });
      setSchedule(false);
      onDone?.();
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <div role="tablist" aria-label="Activity type" className="flex flex-wrap gap-1.5">
        {TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={type === t.value}
            onClick={() => pickType(t.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-small font-medium transition-colors",
              type === t.value ? "border-brand bg-brand text-brand-foreground" : "border-line-strong text-text hover:border-line-navy",
            )}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-3", !compact && "sm:grid-cols-2")}>
        <Field label="Subject" required error={formState.errors.subject?.message} className={cn(!compact && "sm:col-span-2")}>
          <Input aria-invalid={!!formState.errors.subject} {...register("subject")} />
        </Field>
        {type !== "NOTE" && (
          <>
            <Field label="Outcome">
              <NativeSelect {...register("outcome")}>
                <option value="">Select outcome</option>
                {ACTIVITY_OUTCOMES.map((o) => <option key={o}>{o}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Next step">
              <Input placeholder="e.g. Send proposal" {...register("nextStep")} />
            </Field>
          </>
        )}
        {(type === "CALL" || type === "MEETING") && (
          <Field label="Duration (min)">
            <Input type="number" min={0} className="num" {...register("durationMin")} />
          </Field>
        )}
        <Field label="When">
          <Input type="datetime-local" {...register("occurredAt")} />
        </Field>
        <Field label={type === "NOTE" ? "Note" : "Details"} className={cn(!compact && "sm:col-span-2")}>
          <Textarea rows={type === "NOTE" ? 4 : 2} placeholder={type === "NOTE" ? "Write a note…" : "What was discussed?"} {...register("body")} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-ui text-text">
        <input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} className="h-4 w-4 accent-[#09105F]" />
        Schedule a follow-up
      </label>
      {schedule && (
        <Field label="Follow up on" hint="A reminder is sent 1 hour before.">
          <Input type="datetime-local" {...register("followUpAt")} />
        </Field>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Log {TYPES.find((t) => t.value === type)?.label.toLowerCase()}</Button>
      </div>
    </form>
  );
}
