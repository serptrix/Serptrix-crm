import "server-only";
import { addDays, format } from "date-fns";
import { prisma } from "./prisma";
import type { InvoiceFormValues } from "@/components/invoices/invoice-editor";

export async function invoiceDefaults(): Promise<Pick<InvoiceFormValues, "currency" | "taxRate" | "issueDate" | "dueDate" | "discountType" | "discountValue" | "notes">> {
  const profile = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  const now = new Date();
  return {
    currency: (profile?.defaultCurrency ?? "USD") as InvoiceFormValues["currency"],
    taxRate: profile?.defaultTaxRate ? String(profile.defaultTaxRate.toNumber()) : "0",
    issueDate: format(now, "yyyy-MM-dd"),
    dueDate: format(addDays(now, 14), "yyyy-MM-dd"),
    discountType: "PERCENT",
    discountValue: "0",
    notes: "",
  };
}
