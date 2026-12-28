import { z } from "zod";
import type { Priority } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { canDo } from "@/lib/rbac";

const rowSchema = z.record(z.string().optional().nullable());
const schema = z.object({
  rows: z.array(rowSchema).min(1, "The file has no rows").max(5000, "Import up to 5,000 rows at a time"),
  duplicateMode: z.enum(["skip", "update", "create"]).default("skip"),
  dryRun: z.boolean().default(false),
  defaultOwnerId: z.string().optional().nullable(),
});

const norm = (s?: string | null) => (s ?? "").trim();
const digits = (s?: string | null) => (s ?? "").replace(/\D/g, "");
const PRIORITY: Record<string, Priority> = { low: "LOW", medium: "MEDIUM", normal: "MEDIUM", high: "HIGH", urgent: "URGENT", hot: "URGENT" };

export const POST = route({ module: "leads", action: "import" }, async ({ user, req }) => {
  const { rows, duplicateMode, dryRun, defaultOwnerId } = await body(req, schema);
  const canAssign = canDo(user.role, "assign");
  const [stages, sources, services, users] = await Promise.all([
    prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
    prisma.leadSource.findMany(),
    prisma.service.findMany(),
    prisma.user.findMany({ where: { active: true, deletedAt: null }, select: { id: true, name: true, email: true } }),
  ]);
  const byName = <T extends { name: string }>(list: T[], v: string) => list.find((x) => x.name.toLowerCase() === v.toLowerCase());
  const other = byName(sources, "Other");

  // Existing leads for duplicate detection (email, phone last 9 digits)
  const existing = await prisma.lead.findMany({ where: { deletedAt: null }, select: { id: true, name: true, email: true, phone: true, whatsapp: true } });
  const emailMap = new Map<string, (typeof existing)[number]>();
  const phoneMap = new Map<string, (typeof existing)[number]>();
  for (const l of existing) {
    if (l.email) emailMap.set(l.email.toLowerCase(), l);
    for (const p of [l.phone, l.whatsapp]) {
      const d = digits(p);
      if (d.length >= 7) phoneMap.set(d.slice(-9), l);
    }
  }

  const invalid: { row: number; error: string }[] = [];
  const duplicates: { row: number; name: string; existing: string; existingId: string | null; reason: string }[] = [];
  const toCreate: Parameters<typeof prisma.lead.create>[0]["data"][] = [];
  const toUpdate: { id: string; data: Record<string, unknown> }[] = [];
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();

  rows.forEach((r, i) => {
    const rowNo = i + 2; // header is row 1
    const name = norm(r.name) || [norm(r.firstName), norm(r.lastName)].filter(Boolean).join(" ");
    const email = norm(r.email).toLowerCase() || null;
    const phone = norm(r.phone) || null;
    const whatsapp = norm(r.whatsapp) || null;
    if (name.length < 2) return invalid.push({ row: rowNo, error: "Missing name" });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return invalid.push({ row: rowNo, error: `Invalid email "${email}"` });
    if (!email && !phone && !whatsapp) return invalid.push({ row: rowNo, error: "Needs an email or phone" });
    const pd = digits(phone ?? whatsapp).slice(-9);

    // duplicates inside the file
    if ((email && seenEmails.has(email)) || (pd.length >= 7 && seenPhones.has(pd))) {
      duplicates.push({ row: rowNo, name, existing: "another row in this file", existingId: null, reason: "Repeated in file" });
      return;
    }
    if (email) seenEmails.add(email);
    if (pd.length >= 7) seenPhones.add(pd);

    const match = (email && emailMap.get(email)) || (pd.length >= 7 ? phoneMap.get(pd) : undefined);
    const stage = (norm(r.stage) && byName(stages, norm(r.stage))) || stages[0];
    const ownerByCol = norm(r.owner) ? users.find((u) => u.email.toLowerCase() === norm(r.owner).toLowerCase() || u.name.toLowerCase() === norm(r.owner).toLowerCase()) : undefined;
    const ownerId = canAssign ? ownerByCol?.id ?? defaultOwnerId ?? null : user.id;
    const budget = Number(norm(r.budget).replace(/[^0-9.]/g, ""));
    const currency = ["USD", "PKR", "GBP", "AED"].includes(norm(r.currency).toUpperCase()) ? norm(r.currency).toUpperCase() : "USD";
    const data = {
      name,
      company: norm(r.company) || null,
      email,
      phone,
      whatsapp,
      country: norm(r.country) || null,
      city: norm(r.city) || null,
      sourceId: (norm(r.source) ? byName(sources, norm(r.source)) : undefined)?.id ?? other?.id ?? null,
      serviceId: (norm(r.service) ? byName(services, norm(r.service)) : undefined)?.id ?? null,
      budget: Number.isFinite(budget) && budget > 0 ? budget : null,
      budgetCurrency: currency,
      priority: PRIORITY[norm(r.priority).toLowerCase()] ?? "MEDIUM",
      stageId: stage.id,
      lostReason: stage.isLost ? norm(r.lostReason) || "Other" : null,
      ownerId,
      tags: norm(r.tags).split(/[;,|]/).map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20),
      notes: norm(r.notes) || null,
    };
    if (match) {
      duplicates.push({ row: rowNo, name, existing: match.name, existingId: match.id, reason: email && match.email?.toLowerCase() === email ? "Same email" : "Same phone" });
      if (duplicateMode === "update") toUpdate.push({ id: match.id, data: Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== null && k !== "stageId" && k !== "ownerId" && !(Array.isArray(v) && !v.length))) });
      else if (duplicateMode === "create") toCreate.push(data);
      return;
    }
    toCreate.push(data);
  });

  if (dryRun) {
    return { total: rows.length, valid: rows.length - invalid.length - duplicates.length, invalid, duplicates };
  }

  const created = await prisma.$transaction(toCreate.map((data) => prisma.lead.create({ data, select: { id: true, ownerId: true } })));
  await prisma.$transaction(toUpdate.map((u) => prisma.lead.update({ where: { id: u.id }, data: u.data })));
  if (created.length) {
    await prisma.activity.createMany({ data: created.map((c) => ({ type: "SYSTEM" as const, subject: "Lead imported from CSV", userId: user.id, leadId: c.id })) });
  }
  const owners = [...new Set(created.map((c) => c.ownerId).filter(Boolean))] as string[];
  for (const o of owners) {
    const n = created.filter((c) => c.ownerId === o).length;
    await notify([o], "LEAD_ASSIGNED", `${n} imported lead${n > 1 ? "s" : ""} assigned to you`, { link: "/leads?owner=me", actorId: user.id });
  }
  const summary = `Imported ${created.length} leads, updated ${toUpdate.length}, skipped ${invalid.length + (duplicateMode === "skip" ? duplicates.length : duplicates.filter((d) => !d.existingId).length)}`;
  await audit(user.id, "IMPORT", "Lead", null, summary);
  return { created: created.length, updated: toUpdate.length, invalid: invalid.length, duplicates: duplicates.length, summary };
});
