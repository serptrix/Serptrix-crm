"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { CompanyPicker, type PickedCompany } from "@/components/shared/company-picker";
import { UserOptions } from "@/components/shared/user-options";
import { useLookups, useMe } from "@/components/layout/app-context";
import { api, useAction } from "@/lib/client";

const schema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  value: z.coerce.number({ invalid_type_error: "Enter a value" }).nonnegative("Enter a value"),
  currency: z.enum(["USD", "PKR", "GBP", "AED"]),
  probability: z.coerce.number().int().min(0, "0–100").max(100, "0–100"),
  expectedCloseDate: z.string().optional(),
  stageId: z.string().min(1, "Stage is required"),
  serviceId: z.string().optional(),
  companyId: z.string().optional(),
  contactId: z.string().optional(),
  ownerId: z.string().optional(),
  notes: z.string().optional(),
  lostReason: z.string().optional(),
});
type V = z.input<typeof schema>;
export type DealValues = Partial<V> & { id?: string; companyName?: string | null; contacts?: PickedCompany["contacts"]; leadId?: string | null };

export function DealFormDialog({ open, onOpenChange, deal }: { open: boolean; onOpenChange: (o: boolean) => void; deal?: DealValues | null }) {
  const router = useRouter();
  const lookups = useLookups();
  const me = useMe();
  const { run } = useAction();
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [contacts, setContacts] = useState<PickedCompany["contacts"]>([]);
  const { register, handleSubmit, reset, formState, control, watch, setValue, setError } = useForm<V>({ resolver: zodResolver(schema) });
  const defStage = lookups.stages.find((s) => s.tone === "QUALIFIED") ?? lookups.stages[0];

  useEffect(() => {
    if (!open) return;
    reset({
      title: deal?.title ?? "",
      value: deal?.value ?? ("" as unknown as number),
      currency: (deal?.currency ?? lookups.defaultCurrency) as V["currency"],
      probability: deal?.probability ?? defStage?.probability ?? 20,
      expectedCloseDate: deal?.expectedCloseDate ?? "",
      stageId: deal?.stageId ?? defStage?.id,
      serviceId: deal?.serviceId ?? "",
      companyId: deal?.companyId ?? "",
      contactId: deal?.contactId ?? "",
      ownerId: deal?.ownerId ?? me.id,
      notes: deal?.notes ?? "",
      lostReason: deal?.lostReason ?? "",
    });
    setCompanyName(deal?.companyName ?? null);
    setContacts(deal?.contacts ?? []);
  }, [open, deal, reset, lookups.defaultCurrency, defStage, me.id]);

  const stageId = watch("stageId");
  const stage = lookups.stages.find((s) => s.id === stageId);
  const e = formState.errors;

  const onSubmit = handleSubmit(async (v) => {
    if (stage?.isLost && !v.lostReason) return setError("lostReason", { message: "Pick a lost reason" });
    const payload = { ...v, expectedCloseDate: v.expectedCloseDate || null, leadId: deal?.leadId ?? null };
    const res = await run(() => api<{ id: string }>(deal?.id ? `/api/deals/${deal.id}` : "/api/deals", { method: deal?.id ? "PATCH" : "POST", body: payload }), {
      success: deal?.id ? "Deal updated" : `Deal created: ${v.title}`,
    });
    if (res) {
      onOpenChange(false);
      if (!deal?.id) router.push(`/deals/${res.id}`);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={deal?.id ? "Edit deal" : "New deal"} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Deal title" required error={e.title?.message} className="sm:col-span-2"><Input autoFocus placeholder="e.g. Acme – Shopify store" aria-invalid={!!e.title} {...register("title")} /></Field>
            <Field label="Value" required error={e.value?.message}>
              <div className="flex gap-2">
                <NativeSelect className="w-24 shrink-0" {...register("currency")}>{lookups.currencies.map((c) => <option key={c}>{c}</option>)}</NativeSelect>
                <Input type="number" min={0} step="any" className="num" aria-invalid={!!e.value} {...register("value")} />
              </div>
            </Field>
            <Field label="Expected close"><Input type="date" {...register("expectedCloseDate")} /></Field>
            <Field label="Stage" required>
              <NativeSelect
                {...register("stageId", {
                  onChange: (ev) => {
                    const s = lookups.stages.find((x) => x.id === ev.target.value);
                    if (s) setValue("probability", s.probability);
                  },
                })}
              >
                {lookups.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Probability (%)" error={e.probability?.message} hint="Set from the stage; you can override it."><Input type="number" min={0} max={100} className="num" {...register("probability")} /></Field>
            {stage?.isLost && (
              <Field label="Lost reason" required error={e.lostReason?.message} className="sm:col-span-2">
                <NativeSelect aria-invalid={!!e.lostReason} {...register("lostReason")}>
                  <option value="">Select a reason</option>
                  {lookups.lostReasons.map((r) => <option key={r}>{r}</option>)}
                </NativeSelect>
              </Field>
            )}
            <Field label="Company">
              <Controller control={control} name="companyId" render={({ field }) => (
                <CompanyPicker value={field.value} label={companyName} onChange={(c) => { field.onChange(c?.id ?? ""); setCompanyName(c?.name ?? null); setContacts(c?.contacts ?? []); setValue("contactId", c?.contacts[0]?.id ?? ""); }} />
              )} />
            </Field>
            <Field label="Contact">
              <NativeSelect {...register("contactId")} disabled={!contacts.length}>
                <option value="">{contacts.length ? "Select contact" : "Pick a company first"}</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{[c.firstName, c.lastName].filter(Boolean).join(" ")}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Service">
              <NativeSelect {...register("serviceId")}>
                <option value="">Select service</option>
                {lookups.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Owner"><NativeSelect {...register("ownerId")} disabled={!me.can("assign")}><UserOptions empty={false} /></NativeSelect></Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea {...register("notes")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{deal?.id ? "Save deal" : "Create deal"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

