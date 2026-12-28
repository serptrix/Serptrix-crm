"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { UserOptions } from "@/components/shared/user-options";
import { useMe } from "@/components/layout/app-context";
import { api, useAction } from "@/lib/client";

const schema = z.object({
  name: z.string().trim().min(2, "Company name is required"),
  industry: z.string().optional(),
  website: z.string().optional(),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  country: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  ownerId: z.string().optional(),
});
export type CompanyValues = z.infer<typeof schema> & { id?: string };

export function CompanyFormDialog({ open, onOpenChange, company }: { open: boolean; onOpenChange: (o: boolean) => void; company?: CompanyValues | null }) {
  const router = useRouter();
  const me = useMe();
  const { run } = useAction();
  const { register, handleSubmit, reset, formState } = useForm<CompanyValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open) reset({ name: "", industry: "", website: "", email: "", phone: "", country: "", city: "", address: "", notes: "", ownerId: me.id, ...strip(company) });
  }, [open, company, reset, me.id]);
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    const res = await run(() => api<{ id: string }>(company?.id ? `/api/companies/${company.id}` : "/api/companies", { method: company?.id ? "PATCH" : "POST", body: v }), {
      success: company?.id ? "Company updated" : `Company added: ${v.name}`,
    });
    if (res) {
      onOpenChange(false);
      if (!company?.id) router.push(`/companies/${res.id}`);
    }
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={company?.id ? "Edit company" : "Add company"} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Company name" required error={e.name?.message}><Input autoFocus aria-invalid={!!e.name} {...register("name")} /></Field>
            <Field label="Industry"><Input placeholder="e.g. E-commerce" {...register("industry")} /></Field>
            <Field label="Website"><Input placeholder="www.example.com" {...register("website")} /></Field>
            <Field label="Email" error={e.email?.message}><Input type="email" aria-invalid={!!e.email} {...register("email")} /></Field>
            <Field label="Phone"><Input type="tel" {...register("phone")} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Country"><Input {...register("country")} /></Field>
              <Field label="City"><Input {...register("city")} /></Field>
            </div>
            <Field label="Address" className="sm:col-span-2"><Input {...register("address")} /></Field>
            {me.can("assign") && (
              <Field label="Account owner"><NativeSelect {...register("ownerId")}><UserOptions /></NativeSelect></Field>
            )}
            <Field label="Notes" className="sm:col-span-2"><Textarea {...register("notes")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{company?.id ? "Save changes" : "Add company"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** null → "" so inputs stay controlled */
export function strip<T extends object>(o?: T | null): Partial<T> {
  if (!o) return {};
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? ""])) as Partial<T>;
}
