import "server-only";
import { format } from "date-fns";
import { prisma } from "./prisma";
import type { ProposalFormValues } from "@/components/proposals/proposal-editor";

export async function proposalDefaults(): Promise<Pick<ProposalFormValues, "currency" | "taxRate" | "terms" | "issueDate" | "validUntil" | "discountType" | "discountValue" | "notes">> {
  const profile = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  const now = new Date();
  return {
    currency: (profile?.defaultCurrency ?? "USD") as ProposalFormValues["currency"],
    taxRate: profile?.defaultTaxRate ? String(profile.defaultTaxRate.toNumber()) : "0",
    terms: profile?.paymentTerms ?? "",
    issueDate: format(now, "yyyy-MM-dd"),
    validUntil: format(new Date(now.getTime() + 30 * 864e5), "yyyy-MM-dd"),
    discountType: "PERCENT",
    discountValue: "0",
    notes: "",
  };
}
