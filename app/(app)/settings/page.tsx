import Link from "next/link";
import { Building2, Coins, GitBranch, Layers, Megaphone, ThumbsDown } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { CompanyProfileForm, type CompanyProfileValues } from "@/components/settings/company-profile-form";
import { CurrenciesSettings, ServicesSettings, SimpleListSettings, StagesSettings } from "@/components/settings/settings-lists";
import { cn } from "@/lib/utils";

export const metadata = { title: "Settings" };

const TABS = [
  { key: "company", label: "Company profile", icon: Building2 },
  { key: "pipeline", label: "Pipeline stages", icon: GitBranch },
  { key: "sources", label: "Lead sources", icon: Megaphone },
  { key: "services", label: "Services", icon: Layers },
  { key: "lost", label: "Lost reasons", icon: ThumbsDown },
  { key: "currencies", label: "Currencies", icon: Coins },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePage("settings");
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "company";

  let panel: React.ReactNode = null;
  const profile = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  const defaultCurrency = profile?.defaultCurrency ?? "USD";
  if (tab === "company") {
    const currencies = await prisma.currency.findMany({ where: { active: true }, orderBy: { code: "asc" } });
    const v: CompanyProfileValues = {
      name: profile?.name ?? "SERPTRIX", tagline: profile?.tagline ?? "", email: profile?.email ?? "", phone: profile?.phone ?? "", website: profile?.website ?? "",
      address: profile?.address ?? "", taxNumber: profile?.taxNumber ?? "", defaultCurrency: defaultCurrency as CompanyProfileValues["defaultCurrency"],
      defaultTaxRate: String(profile?.defaultTaxRate.toNumber() ?? 0), proposalPrefix: profile?.proposalPrefix ?? "QT", invoicePrefix: profile?.invoicePrefix ?? "INV",
      paymentTerms: profile?.paymentTerms ?? "", bankDetails: profile?.bankDetails ?? "",
    };
    panel = <CompanyProfileForm values={v} currencies={currencies.map((c) => c.code)} />;
  } else if (tab === "pipeline") {
    const stages = await prisma.pipelineStage.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { leads: { where: { deletedAt: null } }, deals: { where: { deletedAt: null } } } } } });
    panel = <StagesSettings rows={stages.map((s) => ({ id: s.id, name: s.name, tone: s.tone, probability: s.probability, isWon: s.isWon, isLost: s.isLost, count: s._count.leads + s._count.deals }))} />;
  } else if (tab === "sources") {
    const rows = await prisma.leadSource.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }], include: { _count: { select: { leads: true } } } });
    panel = <SimpleListSettings kind="sources" toggle noun="Source" title="Lead sources" description="Where leads come from. Turned-off sources stay on existing leads but aren't offered for new ones." rows={rows.map((r) => ({ id: r.id, name: r.name, active: r.active, count: r._count.leads }))} />;
  } else if (tab === "services") {
    const rows = await prisma.service.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }], include: { _count: { select: { leads: true, deals: true, proposalItems: true } } } });
    panel = <ServicesSettings currency={defaultCurrency} rows={rows.map((r) => ({ id: r.id, name: r.name, description: r.description, defaultPrice: r.defaultPrice.toNumber(), active: r.active, count: r._count.leads + r._count.deals + r._count.proposalItems }))} />;
  } else if (tab === "lost") {
    const [rows, leadCounts, dealCounts] = await Promise.all([
      prisma.lostReason.findMany({ orderBy: { order: "asc" } }),
      prisma.lead.groupBy({ by: ["lostReason"], where: { lostReason: { not: null }, deletedAt: null }, _count: true }),
      prisma.deal.groupBy({ by: ["lostReason"], where: { lostReason: { not: null }, deletedAt: null }, _count: true }),
    ]);
    const count = (n: string) => (leadCounts.find((c) => c.lostReason === n)?._count ?? 0) + (dealCounts.find((c) => c.lostReason === n)?._count ?? 0);
    panel = <SimpleListSettings kind="lost-reasons" noun="Reason" title="Lost reasons" description="Offered whenever a lead or deal is marked Lost. They power the lost-reason report." rows={rows.map((r) => ({ id: r.id, name: r.name, count: count(r.name) }))} />;
  } else {
    const rows = await prisma.currency.findMany({ orderBy: { code: "asc" } });
    panel = <CurrenciesSettings rows={rows.map((r) => ({ code: r.code, name: r.name, symbol: r.symbol, rateToUsd: r.rateToUsd.toNumber(), active: r.active, isDefault: r.code === defaultCurrency }))} />;
  }

  return (
    <>
      <PageHeader title="Settings" description="Company details and the lists your team picks from across the CRM." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/settings?tab=${t.key}`}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-ui font-medium transition-colors",
                tab === t.key ? "bg-surface font-semibold text-heading shadow-sm ring-1 ring-line-subtle" : "text-text-muted hover:bg-surface hover:text-heading",
              )}
            >
              <t.icon className={cn("h-4 w-4", tab === t.key ? "text-heading" : "")} />
              {t.label}
              {tab === t.key && <span className="ml-auto hidden h-4 w-1 rounded-full bg-accent lg:block" />}
            </Link>
          ))}
          <p className="mt-3 hidden px-3 text-small text-text-muted lg:block">Your own notification settings are on your <Link href="/profile" className="text-link underline-offset-2 hover:underline">profile</Link>.</p>
        </nav>
        <Card className="overflow-hidden">{panel}</Card>
      </div>
    </>
  );
}
