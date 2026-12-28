import "server-only";
import { prisma } from "./prisma";

export type Rates = Record<string, number>;

export async function getRates(): Promise<Rates> {
  const rows = await prisma.currency.findMany();
  const rates: Rates = { USD: 1 };
  for (const r of rows) rates[r.code] = r.rateToUsd.toNumber();
  return rates;
}

export function toUsd(amount: number, currency: string, rates: Rates) {
  return amount * (rates[currency] ?? 1);
}
