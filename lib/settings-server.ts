import "server-only";
import { z } from "zod";
import { prisma } from "./prisma";
import { badRequest, notFound } from "./api";

export const SETTINGS_KINDS = ["stages", "sources", "services", "lost-reasons", "currencies"] as const;
export type SettingsKind = (typeof SETTINGS_KINDS)[number];

const name = z.string().trim().min(2, "Name is required").max(60);
const tone = z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"]);

export const settingsSchemas = {
  stages: z.object({ name, tone, probability: z.coerce.number().int().min(0).max(100) }),
  sources: z.object({ name, active: z.boolean().default(true) }),
  services: z.object({ name, description: z.string().trim().max(300).optional().nullable(), defaultPrice: z.coerce.number().min(0), active: z.boolean().default(true) }),
  "lost-reasons": z.object({ name }),
  currencies: z.object({ name, symbol: z.string().trim().min(1).max(5), rateToUsd: z.coerce.number().positive("Rate must be above 0"), active: z.boolean() }),
} satisfies Record<SettingsKind, z.ZodTypeAny>;

export const moveSchema = z.object({ move: z.enum(["up", "down"]) });

export function assertKind(kind: string): SettingsKind {
  if (!(SETTINGS_KINDS as readonly string[]).includes(kind)) throw notFound("Setting");
  return kind as SettingsKind;
}

const LABEL: Record<SettingsKind, string> = { stages: "Pipeline stage", sources: "Lead source", services: "Service", "lost-reasons": "Lost reason", currencies: "Currency" };
export const kindLabel = (k: SettingsKind) => LABEL[k];

async function nextOrder(kind: "stages" | "sources" | "services" | "lost-reasons") {
  const agg =
    kind === "stages" ? await prisma.pipelineStage.aggregate({ _max: { order: true } })
    : kind === "sources" ? await prisma.leadSource.aggregate({ _max: { order: true } })
    : kind === "services" ? await prisma.service.aggregate({ _max: { order: true } })
    : await prisma.lostReason.aggregate({ _max: { order: true } });
  return (agg._max.order ?? 0) + 1;
}

export async function createSetting(kind: SettingsKind, raw: unknown) {
  switch (kind) {
    case "stages": {
      const d = settingsSchemas.stages.parse(raw);
      // New open stages slot in before the closing (Won/Lost) stages
      const closing = await prisma.pipelineStage.findMany({ where: { OR: [{ isWon: true }, { isLost: true }] }, orderBy: { order: "asc" } });
      const isClosing = d.tone === "WON" || d.tone === "LOST";
      if (isClosing) throw badRequest("The pipeline already has Won and Lost stages. Rename those instead of adding another.");
      const order = closing[0]?.order ?? (await nextOrder("stages"));
      await prisma.$transaction([
        prisma.pipelineStage.updateMany({ where: { order: { gte: order } }, data: { order: { increment: 1 } } }),
        prisma.pipelineStage.create({ data: { ...d, order, isWon: false, isLost: false } }),
      ]);
      return;
    }
    case "sources": {
      const d = settingsSchemas.sources.parse(raw);
      await prisma.leadSource.create({ data: { ...d, order: await nextOrder("sources") } });
      return;
    }
    case "services": {
      const d = settingsSchemas.services.parse(raw);
      await prisma.service.create({ data: { ...d, order: await nextOrder("services") } });
      return;
    }
    case "lost-reasons": {
      const d = settingsSchemas["lost-reasons"].parse(raw);
      await prisma.lostReason.create({ data: { ...d, order: await nextOrder("lost-reasons") } });
      return;
    }
    case "currencies":
      throw badRequest("Currencies are fixed to USD, PKR, GBP and AED. Edit their rates instead.");
  }
}

export async function updateSetting(kind: SettingsKind, id: string, raw: unknown) {
  if (raw && typeof raw === "object" && "move" in raw) return moveSetting(kind, id, moveSchema.parse(raw).move);
  switch (kind) {
    case "stages": {
      const s = await prisma.pipelineStage.findUnique({ where: { id } });
      if (!s) throw notFound("Stage");
      const d = settingsSchemas.stages.parse(raw);
      // Won/Lost stages keep their meaning; open stages can't become Won/Lost
      const closing = s.isWon || s.isLost;
      const toneOk = closing ? d.tone === s.tone : d.tone !== "WON" && d.tone !== "LOST";
      if (!toneOk) throw badRequest(closing ? "The Won and Lost stages keep their colour so reports stay correct." : "Open stages can't use the Won or Lost colour.");
      const probability = s.isWon ? 100 : s.isLost ? 0 : d.probability;
      await prisma.pipelineStage.update({ where: { id }, data: { name: d.name, tone: d.tone, probability } });
      return;
    }
    case "sources":
      await prisma.leadSource.update({ where: { id }, data: settingsSchemas.sources.parse(raw) });
      return;
    case "services":
      await prisma.service.update({ where: { id }, data: settingsSchemas.services.parse(raw) });
      return;
    case "lost-reasons": {
      const before = await prisma.lostReason.findUnique({ where: { id } });
      if (!before) throw notFound("Lost reason");
      const d = settingsSchemas["lost-reasons"].parse(raw);
      // Keep existing records consistent with the renamed reason
      await prisma.$transaction([
        prisma.lostReason.update({ where: { id }, data: d }),
        prisma.lead.updateMany({ where: { lostReason: before.name }, data: { lostReason: d.name } }),
        prisma.deal.updateMany({ where: { lostReason: before.name }, data: { lostReason: d.name } }),
      ]);
      return;
    }
    case "currencies": {
      const d = settingsSchemas.currencies.parse(raw);
      const profile = await prisma.companyProfile.findUnique({ where: { id: 1 } });
      if (id === "USD" && d.rateToUsd !== 1) throw badRequest("USD is the base currency; its rate is always 1.");
      if (!d.active && profile?.defaultCurrency === id) throw badRequest("You can't turn off the default currency. Change the default in Company profile first.");
      await prisma.currency.update({ where: { code: id }, data: d });
      return;
    }
  }
}

export async function deleteSetting(kind: SettingsKind, id: string) {
  switch (kind) {
    case "stages": {
      const s = await prisma.pipelineStage.findUnique({ where: { id }, include: { _count: { select: { leads: true, deals: true } } } });
      if (!s) throw notFound("Stage");
      if (s.isWon || s.isLost) throw badRequest("The Won and Lost stages can't be deleted.");
      const used = s._count.leads + s._count.deals;
      if (used) throw badRequest(`${used} lead${used === 1 ? "" : "s"} or deal${used === 1 ? "" : "s"} are in “${s.name}”. Move them to another stage first.`);
      const open = await prisma.pipelineStage.count({ where: { isWon: false, isLost: false } });
      if (open <= 1) throw badRequest("Keep at least one open stage.");
      await prisma.pipelineStage.delete({ where: { id } });
      return s.name;
    }
    case "sources": {
      const s = await prisma.leadSource.findUnique({ where: { id }, include: { _count: { select: { leads: true } } } });
      if (!s) throw notFound("Source");
      if (s._count.leads) throw badRequest(`${s._count.leads} leads use “${s.name}”. Turn it off instead so it stays on old leads.`);
      await prisma.leadSource.delete({ where: { id } });
      return s.name;
    }
    case "services": {
      const s = await prisma.service.findUnique({ where: { id }, include: { _count: { select: { leads: true, deals: true, proposalItems: true } } } });
      if (!s) throw notFound("Service");
      const used = s._count.leads + s._count.deals + s._count.proposalItems;
      if (used) throw badRequest(`“${s.name}” is used on ${used} records. Turn it off instead so it stays on them.`);
      await prisma.service.delete({ where: { id } });
      return s.name;
    }
    case "lost-reasons": {
      const r = await prisma.lostReason.delete({ where: { id } }).catch(() => null);
      if (!r) throw notFound("Lost reason");
      return r.name;
    }
    case "currencies":
      throw badRequest("Currencies can't be deleted. Turn one off instead.");
  }
}

async function moveSetting(kind: SettingsKind, id: string, move: "up" | "down") {
  type Row = { id: string; order: number };
  const list: Row[] =
    kind === "stages" ? await prisma.pipelineStage.findMany({ orderBy: { order: "asc" }, select: { id: true, order: true } })
    : kind === "sources" ? await prisma.leadSource.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true, order: true } })
    : kind === "services" ? await prisma.service.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true, order: true } })
    : kind === "lost-reasons" ? await prisma.lostReason.findMany({ orderBy: { order: "asc" }, select: { id: true, order: true } })
    : [];
  const i = list.findIndex((r) => r.id === id);
  const j = move === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  if (kind === "stages") {
    const all = await prisma.pipelineStage.findMany({ where: { id: { in: [list[i].id, list[j].id] } } });
    if (all.some((s) => s.isWon || s.isLost)) throw badRequest("Won and Lost always stay at the end of the pipeline.");
  }
  const reordered = [...list];
  [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  const update = (rid: string, order: number) =>
    kind === "stages" ? prisma.pipelineStage.update({ where: { id: rid }, data: { order } })
    : kind === "sources" ? prisma.leadSource.update({ where: { id: rid }, data: { order } })
    : kind === "services" ? prisma.service.update({ where: { id: rid }, data: { order } })
    : prisma.lostReason.update({ where: { id: rid }, data: { order } });
  await prisma.$transaction(reordered.map((r, idx) => update(r.id, idx + 1)));
}
