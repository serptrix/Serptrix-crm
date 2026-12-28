"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { api, useAction } from "@/lib/client";

const schema = z.object({
  name: z.string().trim().min(2, "Company name is required"),
  tagline: z.string().trim().max(120, "Keep it under 120 characters"),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")),
  phone: z.string().optional(),
  website: z.string().optional(),
  address: z.string().optional(),
  taxNumber: z.string().optional(),
  defaultCurrency: z.enum(["USD", "PKR", "GBP", "AED"]),
  defaultTaxRate: z.string().refine((s) => s !== "" && Number(s) >= 0 && Number(s) <= 100, "Enter 0 to 100"),
  proposalPrefix: z.string().trim().min(1, "Required").max(8, "Max 8 characters"),
  invoicePrefix: z.string().trim().min(1, "Required").max(8, "Max 8 characters"),
  paymentTerms: z.string().optional(),
  bankDetails: z.string().optional(),
});
type V = z.infer<typeof schema>;
export type CompanyProfileValues = V;

export function CompanyProfileForm({ values, currencies }: { values: V; currencies: string[] }) {
  const { run } = useAction();
  const { register, handleSubmit, formState, reset } = useForm<V>({ resolver: zodResolver(schema), defaultValues: values });
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    const res = await run(() => api("/api/settings/profile", { method: "PATCH", body: { ...v, defaultTaxRate: Number(v.defaultTaxRate), email: v.email || null } }), { success: "Company profile saved" });
    if (res) reset(v);
  });
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="border-b border-line-subtle px-5 py-4">
        <h2 className="text-h4 font-semibold text-heading">Company profile</h2>
        <p className="mt-0.5 text-small text-text-muted">Printed on proposal and invoice PDFs, and used for document numbering and defaults.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        <Field label="Company name" required error={e.name?.message}><Input aria-invalid={!!e.name} {...register("name")} /></Field>
        <Field label="Tagline" error={e.tagline?.message}><Input {...register("tagline")} /></Field>
        <Field label="Email" error={e.email?.message}><Input type="email" aria-invalid={!!e.email} {...register("email")} /></Field>
        <Field label="Phone"><Input {...register("phone")} /></Field>
        <Field label="Website"><Input {...register("website")} /></Field>
        <Field label="Tax / NTN number"><Input {...register("taxNumber")} /></Field>
        <Field label="Address" className="md:col-span-2"><Input {...register("address")} /></Field>
        <div className="grid grid-cols-2 gap-4 md:col-span-2 lg:grid-cols-4">
          <Field label="Default currency"><NativeSelect {...register("defaultCurrency")}>{currencies.map((c) => <option key={c}>{c}</option>)}</NativeSelect></Field>
          <Field label="Default tax rate (%)" error={e.defaultTaxRate?.message}><Input type="number" step="any" min={0} max={100} className="num" {...register("defaultTaxRate")} /></Field>
          <Field label="Proposal prefix" error={e.proposalPrefix?.message} hint="e.g. QT-1080"><Input {...register("proposalPrefix")} /></Field>
          <Field label="Invoice prefix" error={e.invoicePrefix?.message} hint="e.g. INV-2075"><Input {...register("invoicePrefix")} /></Field>
        </div>
        <Field label="Default payment terms" className="md:col-span-2" hint="Pre-filled on new proposals and invoices."><Textarea rows={3} {...register("paymentTerms")} /></Field>
        <Field label="Bank details" className="md:col-span-2" hint="Shown at the bottom of invoice PDFs."><Textarea rows={3} {...register("bankDetails")} /></Field>
      </div>
      <div className="flex justify-end gap-2 border-t border-line-subtle px-5 py-4">
        <Button type="button" variant="secondary" disabled={!formState.isDirty} onClick={() => reset(values)}>Discard changes</Button>
        <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>Save profile</Button>
      </div>
    </form>
  );
}
