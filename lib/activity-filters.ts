import type { Prisma } from "@prisma/client";
import { resolveRange } from "./date-range";
import { activityScope } from "./scope";
import type { CurrentUser } from "./session";

export const LOGGED_TYPES = ["CALL", "EMAIL", "WHATSAPP", "MEETING", "NOTE"] as const;

export function activityWhere(user: CurrentUser, sp: Record<string, string | undefined>) {
  const { from, to, label } = resolveRange(sp, "7d");
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.ActivityWhereInput = {
    AND: [
      activityScope(user),
      { occurredAt: { gte: from, lte: to } },
      sp.type ? { type: sp.type as never } : sp.system === "1" ? {} : { type: { in: [...LOGGED_TYPES] } },
      sp.user ? { userId: sp.user } : {},
      sp.outcome ? { outcome: sp.outcome } : {},
      like ? { OR: [{ subject: like }, { body: like }, { nextStep: like }, { lead: { name: like } }, { company: { name: like } }] } : {},
    ],
  };
  return { where, from, to, label };
}
