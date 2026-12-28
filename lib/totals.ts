export type LineInput = { quantity: number; unitPrice: number };

export function computeTotals(
  items: LineInput[],
  discountType: "PERCENT" | "FIXED",
  discountValue: number,
  taxRate: number,
) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const lines = items.map((i) => round(i.quantity * i.unitPrice));
  const subtotal = round(lines.reduce((a, b) => a + b, 0));
  const discountAmount = round(
    Math.min(subtotal, discountType === "PERCENT" ? (subtotal * discountValue) / 100 : discountValue),
  );
  const taxable = subtotal - discountAmount;
  const taxAmount = round((taxable * taxRate) / 100);
  const total = round(taxable + taxAmount);
  return { lines, subtotal, discountAmount, taxAmount, total };
}
