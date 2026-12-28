import { route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { assertKind, deleteSetting, kindLabel, updateSetting } from "@/lib/settings-server";

export const PATCH = route({ module: "settings", action: "manageSettings" }, async ({ user, req, params }) => {
  const kind = assertKind(params.kind);
  const raw = await req.json();
  await updateSetting(kind, params.id, raw);
  const what = raw?.move ? `Reordered ${kindLabel(kind).toLowerCase()}s` : `Updated ${kindLabel(kind).toLowerCase()} “${raw?.name ?? params.id}”`;
  await audit(user.id, "UPDATE", "Settings", params.id, what, raw?.move ? undefined : (raw as never));
  return { ok: true };
});

export const DELETE = route({ module: "settings", action: "manageSettings" }, async ({ user, params }) => {
  const kind = assertKind(params.kind);
  const name = await deleteSetting(kind, params.id);
  await audit(user.id, "DELETE", "Settings", params.id, `Removed ${kindLabel(kind).toLowerCase()} “${name}”`);
  return { ok: true };
});
