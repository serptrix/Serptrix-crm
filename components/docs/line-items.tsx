"use client";
import { useFieldArray, useWatch, type Control, type UseFormRegister, type UseFormSetValue, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { useLookups } from "@/components/layout/app-context";
import { computeTotals } from "@/lib/totals";
import { money } from "@/lib/utils";

import { emptyItem, type LineItemValues } from "@/lib/doc-form";
export { emptyItem, docFormBase, toItemPayload, type LineItemValues } from "@/lib/doc-form";

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyForm = { control: unknown; register: unknown; setValue: unknown; formState: { errors: unknown } };
const unwrap = (form: AnyForm) => form as unknown as UseFormReturn<any>;

/** Pass the whole react-hook-form object of an editor whose values extend DocFormBase. */
export function LineItemsEditor({ form }: { form: AnyForm }) {
  const f = unwrap(form);
  const control: Control<any> = f.control;
  const register: UseFormRegister<any> = f.register;
  const setValue: UseFormSetValue<any> = f.setValue;
  const errors: FieldErrors<any> = f.formState.errors;
  const { services } = useLookups();
  const { fields, append, remove, move } = useFieldArray({ control, name: "items" });
  const items = (useWatch({ control, name: "items" }) ?? []) as LineItemValues[];
  const currency = useWatch({ control, name: "currency" }) as string;
  const itemErrors = (errors?.items ?? []) as Record<number, Record<string, { message?: string }>> & { message?: string; root?: { message?: string } };

  return (
    <div>
      <div className="hidden grid-cols-[20px_minmax(0,1fr)_72px_120px_110px_36px] gap-2 px-1 pb-2 text-label uppercase text-text-muted lg:grid">
        <span /><span>Item</span><span className="text-right">Qty</span><span className="text-right">Unit price</span><span className="text-right">Amount</span><span />
      </div>
      <ul className="grid gap-3 lg:gap-2">
        {fields.map((f, idx) => {
          const row = items[idx] ?? emptyItem();
          const amount = (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0);
          const e = itemErrors[idx] ?? {};
          return (
            <li
              key={f.id}
              className="grid grid-cols-2 gap-2 rounded-md border border-line-subtle p-3 lg:grid-cols-[20px_minmax(0,1fr)_72px_120px_110px_36px] lg:items-start lg:border-0 lg:p-1"
            >
              <div className="hidden flex-col items-center gap-0.5 pt-2 lg:flex">
                <button type="button" disabled={idx === 0} onClick={() => move(idx, idx - 1)} className="text-text-subtle hover:text-heading disabled:opacity-30" aria-label="Move up">
                  <GripVertical className="h-4 w-4" />
                </button>
              </div>
              <div className="col-span-2 grid gap-2 lg:col-span-1">
              <NativeSelect
                aria-label="Service"
                {...register(`items.${idx}.serviceId`, {
                  onChange: (ev) => {
                    const s = services.find((x) => x.id === ev.target.value);
                    if (!s) return;
                    if (!row.description) setValue(`items.${idx}.description`, s.name, { shouldValidate: true });
                    if (!row.unitPrice) setValue(`items.${idx}.unitPrice`, String(s.defaultPrice));
                  },
                })}
              >
                <option value="">Custom item</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
              <div>
                <Input placeholder="What's included" aria-label="Description" aria-invalid={!!e.description} {...register(`items.${idx}.description`)} />
                {e.description?.message && <p className="mt-1 text-small text-danger-text">{e.description.message}</p>}
              </div>
              </div>
              <div>
                <Input type="number" min={0} step="any" className="num text-right" aria-label="Quantity" aria-invalid={!!e.quantity} {...register(`items.${idx}.quantity`)} />
                {e.quantity?.message && <p className="mt-1 text-small text-danger-text">{e.quantity.message}</p>}
              </div>
              <div>
                <Input type="number" min={0} step="any" className="num text-right" aria-label="Unit price" aria-invalid={!!e.unitPrice} {...register(`items.${idx}.unitPrice`)} />
                {e.unitPrice?.message && <p className="mt-1 text-small text-danger-text">{e.unitPrice.message}</p>}
              </div>
              <p className="num flex h-10 items-center justify-start font-semibold text-heading lg:justify-end">{money(amount, currency || "USD")}</p>
              <Button type="button" variant="ghost" size="icon" className="justify-self-end" disabled={fields.length === 1} onClick={() => remove(idx)} aria-label="Remove line">
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
      {(itemErrors.message || itemErrors.root?.message) && <p className="mt-2 text-small text-danger-text">{itemErrors.message ?? itemErrors.root?.message}</p>}
      <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => append(emptyItem())}>
        <Plus /> Add line
      </Button>
    </div>
  );
}

export function TotalsPanel({ form, amountPaid }: { form: AnyForm; amountPaid?: number }) {
  const f = unwrap(form);
  const control: Control<any> = f.control;
  const register: UseFormRegister<any> = f.register;
  const [items, discountType, discountValue, taxRate, currency] = useWatch({ control, name: ["items", "discountType", "discountValue", "taxRate", "currency"] }) as [LineItemValues[], "PERCENT" | "FIXED", string, string, string];
  const t = computeTotals(
    (items ?? []).map((i) => ({ quantity: Number(i.quantity) || 0, unitPrice: Number(i.unitPrice) || 0 })),
    discountType ?? "PERCENT",
    Number(discountValue) || 0,
    Number(taxRate) || 0,
  );
  const m = (n: number) => money(n, currency || "USD");
  return (
    <div className="grid gap-3 text-ui">
      <div className="flex items-center justify-between"><span className="text-text-muted">Subtotal</span><span className="num font-semibold text-heading">{m(t.subtotal)}</span></div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-text-muted">Discount</span>
        <div className="flex items-center gap-2">
          <NativeSelect className="h-9 w-20" aria-label="Discount type" {...register("discountType")}>
            <option value="PERCENT">%</option>
            <option value="FIXED">{currency || "USD"}</option>
          </NativeSelect>
          <Input type="number" min={0} step="any" className="num h-9 w-24 text-right" aria-label="Discount value" {...register("discountValue")} />
        </div>
      </div>
      {t.discountAmount > 0 && <div className="flex justify-end text-small text-text-muted"><span className="num">-{m(t.discountAmount)}</span></div>}
      <div className="flex items-center justify-between gap-3">
        <span className="text-text-muted">Tax rate (%)</span>
        <Input type="number" min={0} max={100} step="any" className="num h-9 w-24 text-right" aria-label="Tax rate" {...register("taxRate")} />
      </div>
      {t.taxAmount > 0 && <div className="flex justify-end text-small text-text-muted"><span className="num">+{m(t.taxAmount)}</span></div>}
      <div className="flex items-center justify-between rounded-md bg-accent px-3 py-2.5 text-accent-foreground">
        <span className="font-heading font-bold">Total</span>
        <span className="num font-numeric text-kpi-sm font-extrabold">{m(t.total)}</span>
      </div>
      {amountPaid !== undefined && amountPaid > 0 && (
        <div className="flex items-center justify-between"><span className="text-text-muted">Already paid</span><span className="num font-semibold text-heading">{m(amountPaid)}</span></div>
      )}
    </div>
  );
}
