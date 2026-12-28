"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { Ban, Download, Eye, Pencil, Send, Wallet, Undo2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { RecordActions } from "@/components/shared/record-actions";
import { useMe } from "@/components/layout/app-context";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { api, useAction } from "@/lib/client";
import { money } from "@/lib/utils";

type Status = "DRAFT" | "SENT" | "PARTIAL" | "PAID" | "CANCELLED";

export function InvoiceActions({ id, number, status, balance, currency, hasPayments }: { id: string; number: string; status: Status; balance: number; currency: string; hasPayments: boolean }) {
  const me = useMe();
  const write = me.write("invoices");
  const { run, pending } = useAction();
  const [pay, setPay] = useState(false);
  const [cancel, setCancel] = useState(false);
  const set = (s: "DRAFT" | "SENT" | "CANCELLED", msg: string) => run(() => api(`/api/invoices/${id}/status`, { body: { status: s } }), { success: msg });

  return (
    <>
      <RecordActions deleteUrl={`/api/invoices/${id}`} name={`Invoice ${number}`} redirectTo="/invoices" canDelete={me.can("delete")}>
        <Button variant="secondary" asChild><a href={`/api/invoices/${id}/pdf`} target="_blank" rel="noopener noreferrer"><Eye /> Preview PDF</a></Button>
        <Button variant="secondary" asChild><a href={`/api/invoices/${id}/pdf?download=1`}><Download /> Download</a></Button>
        {write && status !== "PAID" && status !== "CANCELLED" && <Button variant="secondary" asChild><Link href={`/invoices/${id}/edit`}><Pencil /> Edit</Link></Button>}
        {write && status === "DRAFT" && <Button onClick={() => set("SENT", `Invoice ${number} marked as sent`)} loading={pending}><Send /> Mark as sent</Button>}
        {write && (status === "SENT" || status === "PARTIAL") && <Button variant="accent" onClick={() => setPay(true)}><Wallet /> Record payment</Button>}
        {write && status === "CANCELLED" && <Button variant="ghost" onClick={() => set("SENT", `Invoice ${number} reopened`)} loading={pending}><Undo2 /> Reopen</Button>}
        {write && !hasPayments && (status === "SENT" || status === "DRAFT") && <Button variant="ghost" onClick={() => setCancel(true)}><Ban /> Cancel</Button>}
      </RecordActions>
      <PaymentDialog open={pay} onOpenChange={setPay} invoiceId={id} balance={balance} currency={currency} />
      <ConfirmDialog
        open={cancel}
        onOpenChange={setCancel}
        title={`Cancel invoice ${number}?`}
        description="It stays on record but no longer counts as outstanding. You can reopen it later."
        confirmLabel="Cancel invoice"
        loading={pending}
        onConfirm={async () => { await set("CANCELLED", `Invoice ${number} cancelled`); setCancel(false); }}
      />
    </>
  );
}

function PaymentDialog({ open, onOpenChange, invoiceId, balance, currency }: { open: boolean; onOpenChange: (o: boolean) => void; invoiceId: string; balance: number; currency: string }) {
  const { run } = useAction();
  const schema = z.object({
    amount: z.string().refine((v) => Number(v) > 0, "Enter an amount above 0").refine((v) => Number(v) <= balance + 0.001, `Can't exceed the balance of ${money(balance, currency)}`),
    method: z.enum(["BANK_TRANSFER", "CARD", "PAYPAL", "WISE", "PAYONEER", "CASH", "OTHER"]),
    paidAt: z.string().min(1, "Pick the payment date"),
    reference: z.string(),
    note: z.string(),
  });
  type V = z.infer<typeof schema>;
  const { register, handleSubmit, formState, reset, setValue } = useForm<V>({
    resolver: zodResolver(schema),
    values: open ? { amount: String(balance), method: "BANK_TRANSFER", paidAt: format(new Date(), "yyyy-MM-dd"), reference: "", note: "" } : undefined,
  });
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    const res = await run(() => api<{ status: string }>(`/api/invoices/${invoiceId}/payments`, { body: { ...v, amount: Number(v.amount) } }), {
      success: Number(v.amount) >= balance - 0.001 ? "Payment recorded. Invoice is fully paid" : `Payment of ${money(Number(v.amount), currency)} recorded`,
    });
    if (res) { onOpenChange(false); reset(); }
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title="Record payment" description={`Balance due: ${money(balance, currency)}`} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid gap-4">
            <Field label={`Amount (${currency})`} required error={e.amount?.message}>
              <div className="flex gap-2">
                <Input type="number" min={0} step="any" className="num" autoFocus aria-invalid={!!e.amount} {...register("amount")} />
                <Button type="button" variant="secondary" size="sm" className="h-10" onClick={() => setValue("amount", String(Math.round((balance / 2) * 100) / 100), { shouldValidate: true })}>50%</Button>
                <Button type="button" variant="secondary" size="sm" className="h-10" onClick={() => setValue("amount", String(balance), { shouldValidate: true })}>Full</Button>
              </div>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Method"><NativeSelect {...register("method")}>{Object.entries(PAYMENT_METHOD_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
              <Field label="Paid on" required error={e.paidAt?.message}><Input type="date" {...register("paidAt")} /></Field>
            </div>
            <Field label="Reference" hint="Transaction ID or cheque number"><Input {...register("reference")} /></Field>
            <Field label="Note"><Input {...register("note")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>Record payment</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RemovePaymentButton({ id, label }: { id: string; label: string }) {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Remove payment ${label}`}><Trash2 /></Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Remove this payment?"
        description={`${label} will be removed and the invoice balance recalculated.`}
        confirmLabel="Remove payment"
        loading={pending}
        onConfirm={async () => { await run(() => api(`/api/payments/${id}`, { method: "DELETE" }), { success: "Payment removed" }); setOpen(false); }}
      />
    </>
  );
}
