import { route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { assertKind, createSetting, kindLabel } from "@/lib/settings-server";

export const POST = route({ module: "settings", action: "manageSettings" }, async ({ user, req, params }) => {
  const kind = assertKind(params.kind);
  const raw = await req.json();
  await createSetting(kind, raw);
  await audit(user.id, "CREATE", "Settings", null, `Added ${kindLabel(kind).toLowerCase()} “${raw?.name ?? ""}”`);
  return { ok: true };
});
