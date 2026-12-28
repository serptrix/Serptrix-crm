"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Handshake } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { CompanyPicker, type PickedCompany } from "@/components/shared/company-picker";
import { useLookups } from "@/components/layout/app-context";
import { LineItemsEditor, TotalsPanel, docFormBase, toItemPayload, type LineItemValues } from "@/components/docs/line-items";
import { api, useAction } from "@/lib/client";

const schema = z
  .object({
    ...docFormBase,
    title: z.string().trim().min(2, "Title is required"),
    companyId: z.string().min(1, "Pick the client company"),
    contactId: z.string(),
    issueDate: z.string().min(1, "Issue date is required"),
    validUntil: z.string(),
    notes: z.string(),
    terms: z.string(),
  })
  .refine((v) => !v.validUntil || v.validUntil >= v.issueDate, { path: ["validUntil"], message: "Must be after the issue date" });
export type ProposalFormValues = z.infer<typeof schema>;

export function ProposalEditor({
  id, initial, companyName, contacts, deal, leadId,
}: {
  id?: string;
  initial: ProposalFormValues;
  companyName?: string | null;
  contacts: PickedCompany["contacts"];
  deal?: { id: string; title: string } | null;
  leadId?: string | null;
}) {
  const router = useRouter();
  const { currencies } = useLookups();
  const { run } = useAction();
  const [pickedName, setPickedName] = useState(companyName ?? null);
  const [contactList, setContactList] = useState(contacts);
  const [submitting, setSubmitting] = useState<"DRAFT" | "SENT" | null>(null);
  const form = useForm<ProposalFormValues>({ resolver: zodResolver(schema), defaultValues: initial });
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
        validUntil: v.validUntil || null,
        contactId: v.contactId || null,
        dealId: deal?.id ?? null,
        leadId: leadId ?? null,
      };
      const res = await run(() => api<{ id: string; number?: string }>(id ? `/api/proposals/${id}` : "/api/proposals", { method: id ? "PATCH" : "POST", body: payload }), {
        success: id ? "Proposal saved" : status === "SENT" ? "Proposal created and marked as sent" : "Proposal saved as draft",
        refresh: false,
      });
      setSubmitting(null);
      if (res) {
        router.push(`/proposals/${res.id}`);
      }
    })();

  return (
    <form onSubmit={(ev) => { ev.preventDefault(); save("DRAFT"); }} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardHeader><CardTitle>Proposal details</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
            <Field label="Title" required error={e.title?.message} className="sm:col-span-2">
              <Input placeholder="e.g. Website redesign & SEO launch" aria-invalid={!!e.title} {...register("title")} />
            </Field>
            <Field label="Client company" required error={e.companyId?.message}>
              <Controller
                control={control}
                name="companyId"
                render={({ field }) => (
                  <CompanyPicker
                    value={field.value}
                    label={pickedName}
                    invalid={!!e.companyId}
                    onChange={(c) => {
                      field.onChange(c?.id ?? "");
                      setPickedName(c?.name ?? null);
                      setContactList(c?.contacts ?? []);
                      setValue("contactId", c?.contacts[0]?.id ?? "");
                    }}
                  />
                )}
              />
            </Field>
            <Field label="Contact person">
              <NativeSelect {...register("contactId")} disabled={!contactList.length}>
                <option value="">{contactList.length ? "Select contact" : "Pick a company first"}</option>
                {contactList.map((c) => <option key={c.id} value={c.id}>{[c.firstName, c.lastName].filter(Boolean).join(" ")}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Currency"><NativeSelect {...register("currency")}>{currencies.map((c) => <option key={c}>{c}</option>)}</NativeSelect></Field>
            {deal ? (
              <Field label="Deal">
                <Link href={`/deals/${deal.id}`} className="flex h-10 items-center gap-2 truncate rounded-md border border-line-subtle bg-surface-muted px-3 text-ui text-link hover:underline"><Handshake className="h-4 w-4 shrink-0" />{deal.title}</Link>
              </Field>
            ) : <div className="hidden sm:block" />}
            <Field label="Issue date" required error={e.issueDate?.message}><Input type="date" {...register("issueDate")} /></Field>
            <Field label="Valid until" error={e.validUntil?.message}><Input type="date" aria-invalid={!!e.validUntil} {...register("validUntil")} /></Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Line items</CardTitle></CardHeader>
          <CardContent className="pt-4">
            <LineItemsEditor form={form} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Notes & terms</CardTitle></CardHeader>
          <CardContent className="grid gap-4 pt-4">
            <Field label="Notes for the client" hint="Shown above the terms on the PDF."><Textarea rows={3} {...register("notes")} /></Field>
            <Field label="Terms & conditions"><Textarea rows={4} {...register("terms")} /></Field>
          </CardContent>
        </Card>
      </div>

      <div className="xl:sticky xl:top-20 xl:self-start">
        <Card>
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="grid gap-4 pt-4">
            <TotalsPanel form={form} />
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
