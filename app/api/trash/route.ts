import { z } from "zod";
import { badRequest, body, notFound, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { findTrashed, restoreRecord, TRASH_LABELS, TRASH_TYPES } from "@/lib/trash-server";

const schema = z.object({ items: z.array(z.object({ type: z.enum(TRASH_TYPES), id: z.string().min(1) })).min(1).max(200) });

/** Restores one or more soft-deleted records. */
export const POST = route({ module: "trash", action: "restore" }, async ({ user, req }) => {
  const { items } = await body(req, schema);
  let restored = 0;
  for (const it of items) {
    const rec = await findTrashed(user, it.type, it.id);
    if (!rec) {
      if (items.length === 1) throw notFound(TRASH_LABELS[it.type].one);
      continue;
    }
    await restoreRecord(it.type, it.id);
    await audit(user.id, "RESTORE", TRASH_LABELS[it.type].entity, it.id, `Restored ${TRASH_LABELS[it.type].one.toLowerCase()} ${rec.title} from trash`);
    restored++;
  }
  if (!restored) throw badRequest("Nothing to restore. The items may already be restored.");
  return { restored };
});
