import { Prisma } from "@prisma/client";

/** Replaces Prisma.Decimal with number, recursively, so data can cross to client components. */
export type Plain<T> = T extends Prisma.Decimal
  ? number
  : T extends Date
    ? Date
    : T extends Array<infer U>
      ? Plain<U>[]
      : T extends object
        ? { [K in keyof T]: Plain<T[K]> }
        : T;

export function plain<T>(value: T): Plain<T> {
  return convert(value) as Plain<T>;
}

function convert(v: unknown): unknown {
  if (v === null || v === undefined) return v;
  if (Prisma.Decimal.isDecimal(v)) return (v as Prisma.Decimal).toNumber();
  if (v instanceof Date) return v;
  if (Array.isArray(v)) return v.map(convert);
  if (typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = convert(val);
    return out;
  }
  return v;
}

export const num = (d: Prisma.Decimal | number | null | undefined) =>
  d === null || d === undefined ? 0 : typeof d === "number" ? d : d.toNumber();
