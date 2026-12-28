import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function audit(
  userId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  summary: string,
  changes?: Prisma.InputJsonValue,
) {
  await prisma.auditLog.create({ data: { userId, action, entity, entityId, summary, changes } });
}

/** Returns {field: {from, to}} for fields that changed. */
export function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(after)) {
    const a = norm(before[key]);
    const b = norm(after[key]);
    if (JSON.stringify(a) !== JSON.stringify(b)) out[key] = { from: a ?? null, to: b ?? null };
  }
  return out;
}

function norm(v: unknown) {
  if (v && typeof v === "object" && "toNumber" in (v as object)) return (v as { toNumber(): number }).toNumber();
  if (v instanceof Date) return v.toISOString();
  return v;
}
