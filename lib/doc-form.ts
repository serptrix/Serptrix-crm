import { z } from "zod";

/** Line-item form pieces shared by the proposal and invoice editors (safe to import on the server). */
export type LineItemValues = { serviceId: string; description: string; quantity: string; unitPrice: string };

export const emptyItem = (): LineItemValues => ({ serviceId: "", description: "", quantity: "1", unitPrice: "" });

export const lineItemFormSchema = z.object({
  serviceId: z.string(),
  description: z.string().trim().min(1, "Describe the item"),
  quantity: z.string().refine((v) => Number(v) > 0, "Qty above 0"),
  unitPrice: z.string().refine((v) => v !== "" && Number(v) >= 0, "Enter a price"),
});
export const docFormBase = {
  currency: z.enum(["USD", "PKR", "GBP", "AED"]),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.string().refine((v) => !v || Number(v) >= 0, "Can't be negative"),
  taxRate: z.string().refine((v) => !v || (Number(v) >= 0 && Number(v) <= 100), "0–100"),
  items: z.array(lineItemFormSchema).min(1, "Add at least one line item"),
};
export const toItemPayload = (items: LineItemValues[]) =>
  items.map((i) => ({ serviceId: i.serviceId || null, description: i.description.trim(), quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) }));
