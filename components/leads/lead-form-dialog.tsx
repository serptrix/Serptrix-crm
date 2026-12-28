"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { TagInput } from "@/components/shared/tag-input";
import { UserOptions } from "@/components/shared/user-options";
import { useLookups, useMe } from "@/components/layout/app-context";
import { leadSchema, type LeadInput } from "@/lib/validators";
import { api, ClientApiError } from "@/lib/client";

export type LeadFormValues = Partial<LeadInput> & { id?: string };

export function LeadFormDialog({
  open,
  onOpenChange,
  lead,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lead?: LeadFormValues;
  onSaved?: (id: string) => void;
}) {
  const router = useRouter();
  const lookups = useLookups();
  const me = useMe();
  const editing = !!lead?.id;
  const defaults = (): LeadInput => {
    const base: LeadInput = {
    name: "",
    company: "",
    email: "",
    phone: "",
    whatsapp: "",
    country: "",
    city: "",
    sourceId: lookups.sources[0]?.id ?? "",
    serviceId: lookups.services[0]?.id ?? "",
    budget: null,
    budgetCurrency: lookups.defaultCurrency as LeadInput["budgetCurrency"],
    priority: "MEDIUM",
    stageId: lookups.stages[0]?.id ?? "",
    ownerId: me.role === "PROJECT_MANAGER" ? null : me.id,
    tags: [],
    notes: "",
    lostReason: null,
    lostNote: null,
    };
    return { ...base, ...lead } as LeadInput;
  };
  const form = useForm<LeadInput>({ resolver: zodResolver(leadSchema) as never, defaultValues: defaults() });
  const { register, handleSubmit, formState, watch, control, reset, setError } = form;
  const errors = formState.errors;

  useEffect(() => {
    if (open) reset(defaults());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead?.id]);

  const stageId = watch("stageId");
  const isLost = lookups.stages.find((s) => s.id === stageId)?.isLost;

  const onSubmit = handleSubmit(async (values) => {
    if (isLost && !values.lostReason) {
      setError("lostReason", { message: "Pick a lost reason" });
      return;
    }
    try {
      const res = await api<{ id: string; duplicate?: string }>(editing ? `/api/leads/${lead!.id}` : "/api/leads", {
        method: editing ? "PATCH" : "POST",
        body: values,
      });
      toast.success(editing ? "Lead updated" : `Lead added: ${values.name}`, {
        description: res.duplicate ? `Heads up: ${res.duplicate}` : undefined,
        action: !editing ? { label: "Open", onClick: () => router.push(`/leads/${res.id}`) } : undefined,
      });
      onOpenChange(false);
      onSaved?.(res.id);
      router.refresh();
    } catch (e) {
      if (e instanceof ClientApiError && e.fields) {
        for (const [k, v] of Object.entries(e.fields)) setError(k as keyof LeadInput, { message: v[0] });
      }
      toast.error(e instanceof Error ? e.message : "Could not save the lead.");
    }
  });

  const err = (k: keyof LeadInput) => errors[k]?.message as string | undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={editing ? "Edit lead" : "Add lead"} description={editing ? undefined : "Add an email or phone so the team can reach them."} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={err("name")}>
              <Input autoFocus placeholder="e.g. Sarah Collins" aria-invalid={!!err("name")} {...register("name")} />
            </Field>
            <Field label="Company" error={err("company")}>
              <Input placeholder="Company name" {...register("company")} />
            </Field>
            <Field label="Email" error={err("email")}>
              <Input type="email" placeholder="name@company.com" aria-invalid={!!err("email")} {...register("email")} />
            </Field>
            <Field label="Phone" error={err("phone")}>
              <Input type="tel" placeholder="+1 555 123 4567" {...register("phone")} />
            </Field>
            <Field label="WhatsApp" error={err("whatsapp")}>
              <Input type="tel" placeholder="Same as phone if blank" {...register("whatsapp")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Country">
                <Input placeholder="Country" {...register("country")} />
              </Field>
              <Field label="City">
                <Input placeholder="City" {...register("city")} />
              </Field>
            </div>
            <Field label="Source">
              <NativeSelect {...register("sourceId")}>
                <option value="">Select source</option>
                {lookups.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Service interested in">
              <NativeSelect {...register("serviceId")}>
                <option value="">Select service</option>
                {lookups.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Budget" error={err("budget")}>
              <div className="flex gap-2">
                <NativeSelect className="w-24 shrink-0" {...register("budgetCurrency")}>
                  {lookups.currencies.map((c) => <option key={c}>{c}</option>)}
                </NativeSelect>
                <Input type="number" min={0} step="any" placeholder="0" className="num" {...register("budget")} />
              </div>
            </Field>
            <Field label="Priority">
              <NativeSelect {...register("priority")}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </NativeSelect>
            </Field>
            <Field label="Stage" required error={err("stageId")}>
              <NativeSelect {...register("stageId")}>
                {lookups.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Assigned to">
              <NativeSelect {...register("ownerId")} disabled={!me.can("assign") && editing}>
                <UserOptions empty={me.can("assign") ? "Unassigned" : false} />
              </NativeSelect>
            </Field>
            {isLost && (
              <>
                <Field label="Lost reason" required error={err("lostReason")}>
                  <NativeSelect aria-invalid={!!err("lostReason")} {...register("lostReason")}>
                    <option value="">Select a reason</option>
                    {lookups.lostReasons.map((r) => <option key={r}>{r}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Lost note">
                  <Input placeholder="Optional detail" {...register("lostNote")} />
                </Field>
              </>
            )}
            <Field label="Tags" className="sm:col-span-2" hint="Press Enter or comma to add a tag.">
              <Controller control={control} name="tags" render={({ field }) => <TagInput value={field.value ?? []} onChange={field.onChange} />} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={3} placeholder="Requirements, timeline, anything useful" {...register("notes")} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{editing ? "Save changes" : "Add lead"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
