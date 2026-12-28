import "server-only";
import { cache } from "react";
import { prisma } from "./prisma";

export const getLookups = cache(async () => {
  const [stages, sources, services, users, lostReasons, currencies, profile] = await Promise.all([
    prisma.pipelineStage.findMany({ orderBy: { order: "asc" } }),
    prisma.leadSource.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { name: "asc" }] }),
    prisma.service.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      where: { active: true, deletedAt: null },
      select: { id: true, name: true, role: true, managerId: true },
      orderBy: { name: "asc" },
    }),
    prisma.lostReason.findMany({ orderBy: { order: "asc" } }),
    prisma.currency.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.companyProfile.findUnique({ where: { id: 1 } }),
  ]);
  return {
    stages: stages.map((s) => ({ id: s.id, name: s.name, tone: s.tone, order: s.order, probability: s.probability, isWon: s.isWon, isLost: s.isLost })),
    sources: sources.map((s) => ({ id: s.id, name: s.name })),
    services: services.map((s) => ({ id: s.id, name: s.name, defaultPrice: s.defaultPrice.toNumber() })),
    users,
    lostReasons: lostReasons.map((r) => r.name),
    currencies: currencies.map((c) => c.code),
    defaultCurrency: profile?.defaultCurrency ?? "USD",
    defaultTaxRate: profile?.defaultTaxRate.toNumber() ?? 0,
  };
});

export type Lookups = Awaited<ReturnType<typeof getLookups>>;
