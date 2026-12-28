"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { CompanyPicker } from "@/components/shared/company-picker";
import { api, useAction } from "@/lib/client";
import { strip } from "./company-form-dialog";

const schema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().optional(),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  jobTitle: z.string().optional(),
  companyId: z.string().optional(),
  notes: z.string().optional(),
});
export type ContactValues = z.infer<typeof schema> & { id?: string; companyName?: string | null };

export function ContactFormDialog({ open, onOpenChange, contact }: { open: boolean; onOpenChange: (o: boolean) => void; contact?: ContactValues | null }) {
  const router = useRouter();
  const { run } = useAction();
  const [companyName, setCompanyName] = useState<string | null>(contact?.companyName ?? null);
  const { register, handleSubmit, reset, formState, control } = useForm<ContactValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open) {
      const { companyName: cn, ...rest } = contact ?? {};
      reset({ firstName: "", lastName: "", email: "", phone: "", whatsapp: "", jobTitle: "", companyId: "", notes: "", ...strip(rest) });
      setCompanyName(cn ?? null);
    }
  }, [open, contact, reset]);
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    const { companyName: _ignored, ...payload } = v;
    void _ignored;
    const res = await run(() => api<{ id: string }>(contact?.id ? `/api/contacts/${contact.id}` : "/api/contacts", { method: contact?.id ? "PATCH" : "POST", body: payload }), {
      success: contact?.id ? "Contact updated" : `Contact added: ${v.firstName}`,
    });
    if (res) {
      onOpenChange(false);
      if (!contact?.id) router.push(`/contacts/${res.id}`);
    }
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title={contact?.id ? "Edit contact" : "Add contact"} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name" required error={e.firstName?.message}><Input autoFocus aria-invalid={!!e.firstName} {...register("firstName")} /></Field>
            <Field label="Last name"><Input {...register("lastName")} /></Field>
            <Field label="Email" error={e.email?.message}><Input type="email" aria-invalid={!!e.email} {...register("email")} /></Field>
            <Field label="Job title"><Input placeholder="e.g. Marketing Manager" {...register("jobTitle")} /></Field>
            <Field label="Phone"><Input type="tel" {...register("phone")} /></Field>
            <Field label="WhatsApp"><Input type="tel" {...register("whatsapp")} /></Field>
            <Field label="Company" className="sm:col-span-2">
              <Controller control={control} name="companyId" render={({ field }) => (
                <CompanyPicker value={field.value} label={companyName} onChange={(c) => { field.onChange(c?.id ?? ""); setCompanyName(c?.name ?? null); }} />
              )} />
            </Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea {...register("notes")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{contact?.id ? "Save changes" : "Add contact"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
