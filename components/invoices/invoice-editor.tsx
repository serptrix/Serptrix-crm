"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileText, FolderKanban } from "lucide-react";
import { addDays, format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { CompanyPicker } from "@/components/shared/company-picker";
import { useLookups } from "@/components/layout/app-context";
import { LineItemsEditor, TotalsPanel, docFormBase, toItemPayload, type LineItemValues } from "@/components/docs/line-items";
import { api, useAction } from "@/lib/client";

const schema = z
  .object({
    ...docFormBase,
    companyId: z.string().min(1, "Pick the client company"),
    issueDate: z.string().min(1, "Issue date is required"),
    dueDate: z.string().min(1, "Due date is required"),
    notes: z.string(),
  })
  .refine((v) => v.dueDate >= v.issueDate, { path: ["dueDate"], message: "Due date must be on or after the issue date" });
export type InvoiceFormValues = z.infer<typeof schema>;

export function InvoiceEditor({
  id, initial, companyName, links, amountPaid,
}: {
  id?: string;
  initial: InvoiceFormValues;
  companyName?: string | null;
  links: { proposal?: { id: string; number: string } | null; project?: { id: string; name: string } | null; dealId?: string | null };
  amountPaid?: number;
}) {
  const router = useRouter();
  const { currencies } = useLookups();
  const { run } = useAction();
  const [picked, setPicked] = useState(companyName ?? null);
  const [submitting, setSubmitting] = useState<"DRAFT" | "SENT" | null>(null);
  const form = useForm<InvoiceFormValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const { register, control, handleSubmit, setValue, formState } = form;
  const e = formState.errors;

  const save = (status: "DRAFT" | "SENT") =>
    handleSubmit(async (v) => {
      setSubmitting(status);
      const payload = {
        ...v,
        items: toItemPayload(v.items as LineItemValues[]),
        status,
        discountValue: Number(v.discountValue) || 0,
        taxRate: Number(v.taxRate) || 0,
        proposalId: links.proposal?.id ?? null,
        projectId: links.project?.id ?? null,
        dealId: links.dealId ?? null,
      };
      const res = await run(() => api<{ id: string }>(id ? `/api/invoices/${id}` : "/api/invoices", { method: id ? "PATCH" : "POST", body: payload }), {
        success: id ? "Invoice saved" : status === "SENT" ? "Invoice created and marked as sent" : "Invoice saved as draft",
        refresh: false,
      });
      setSubmitting(null);
      if (res) {
        router.push(`/invoices/${res.id}`);
      }
    })();

  return (
    <form onSubmit={(ev) => { ev.preventDefault(); save("DRAFT"); }} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardHeader><CardTitle>Invoice details</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
            <Field label="Bill to" required error={e.companyId?.message}>
              <Controller
                control={control}
                name="companyId"
                render={({ field }) => <CompanyPicker value={field.value} label={picked} invalid={!!e.companyId} onChange={(c) => { field.onChange(c?.id ?? ""); setPicked(c?.name ?? null); }} />}
              />
            </Field>
            <Field label="Currency"><NativeSelect {...register("currency")}>{currencies.map((c) => <option key={c}>{c}</option>)}</NativeSelect></Field>
            <Field label="Issue date" required error={e.issueDate?.message}><Input type="date" {...register("issueDate")} /></Field>
            <Field label="Due date" required error={e.dueDate?.message}>
              <div className="flex gap-2">
                <Input type="date" aria-invalid={!!e.dueDate} {...register("dueDate")} />
                <NativeSelect
                  aria-label="Payment terms"
                  className="w-28 shrink-0"
                  defaultValue=""
                  onChange={(ev) => {
                    const days = Number(ev.target.value);
                    const issue = form.getValues("issueDate");
                    if (days && issue) setValue("dueDate", format(addDays(new Date(`${issue}T12:00:00`), days), "yyyy-MM-dd"), { shouldValidate: true });
                    ev.target.value = "";
                  }}
                >
                  <option value="">Terms…</option>
                  <option value="7">Net 7</option>
                  <option value="14">Net 14</option>
                  <option value="30">Net 30</option>
                </NativeSelect>
              </div>
            </Field>
            {(links.proposal || links.project) && (
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {links.proposal && <Link href={`/proposals/${links.proposal.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-line-subtle bg-surface-muted px-2.5 py-1.5 text-small text-link hover:underline"><FileText className="h-3.5 w-3.5" />From proposal {links.proposal.number}</Link>}
                {links.project && <Link href={`/projects/${links.project.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-line-subtle bg-surface-muted px-2.5 py-1.5 text-small text-link hover:underline"><FolderKanban className="h-3.5 w-3.5" />{links.project.name}</Link>}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Line items</CardTitle></CardHeader>
          <CardContent className="pt-4"><LineItemsEditor form={form} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
          <CardContent className="pt-4">
            <Field hint="Payment terms and bank details from Settings are added to the PDF automatically."><Textarea rows={3} placeholder="e.g. 50% advance for the website project" {...register("notes")} /></Field>
          </CardContent>
        </Card>
      </div>
      <div className="xl:sticky xl:top-20 xl:self-start">
        <Card>
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="grid gap-4 pt-4">
            <TotalsPanel form={form} amountPaid={amountPaid} />
            <div className="grid gap-2 border-t border-line-subtle pt-4">
              {id ? (
                <Button type="submit" loading={submitting === "DRAFT"}>Save changes</Button>
              ) : (
                <>
                  <Button type="button" variant="accent" loading={submitting === "SENT"} onClick={() => save("SENT")}>Create & mark as sent</Button>
                  <Button type="submit" variant="secondary" loading={submitting === "DRAFT"}>Save as draft</Button>
                </>
              )}
              <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
