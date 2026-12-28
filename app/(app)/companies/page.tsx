import Link from "next/link";
import { Building2 } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { companyScope } from "@/lib/scope";
import { getRates, toUsd } from "@/lib/currency";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Table, TD, TH, TR, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { AddCompanyButton } from "@/components/clients/client-actions";
import { money, number, fmtDate } from "@/lib/utils";

export const metadata = { title: "Companies" };
const PAGE = 30;

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("companies");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.CompanyWhereInput = {
    AND: [
      companyScope(user),
      like ? { OR: [{ name: like }, { email: like }, { website: like }, { city: like }, { country: like }, { industry: like }] } : {},
      sp.industry ? { industry: sp.industry } : {},
      sp.type === "clients" ? { deals: { some: { stage: { isWon: true }, deletedAt: null } } } : sp.type === "prospects" ? { deals: { none: { stage: { isWon: true } } } } : {},
    ],
  };
  const [rows, total, industries, rates] = await Promise.all([
    prisma.company.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        owner: { select: { name: true } },
        _count: { select: { contacts: { where: { deletedAt: null } }, projects: { where: { deletedAt: null } } } },
        deals: { where: { deletedAt: null }, select: { value: true, currency: true, stage: { select: { isWon: true, isLost: true } } } },
        invoices: { where: { deletedAt: null, status: { notIn: ["DRAFT", "CANCELLED"] } }, select: { total: true, amountPaid: true, currency: true } },
      },
    }),
    prisma.company.count({ where }),
    prisma.company.findMany({ where: { deletedAt: null, industry: { not: null } }, distinct: ["industry"], select: { industry: true }, orderBy: { industry: "asc" } }),
    getRates(),
  ]);

  return (
    <>
      <PageHeader title="Companies" description={`${number(total)} client and prospect companies`} actions={<AddCompanyButton />} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search companies…" />
        <FilterSelect param="type" label="Type" options={[{ value: "clients", label: "Clients (won a deal)" }, { value: "prospects", label: "Prospects" }]} />
        <FilterSelect param="industry" label="Industry" options={industries.map((i) => ({ value: i.industry!, label: i.industry! }))} />
      </div>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Building2} title={sp.q ? "No companies match" : "No companies yet"} description="Companies are created when you convert a lead, or add one yourself." action={<AddCompanyButton />} />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Company</TH>
                <TH className="hidden md:table-cell">Industry</TH>
                <TH className="hidden lg:table-cell">Location</TH>
                <TH className="text-right">Contacts</TH>
                <TH className="text-right">Won (USD)</TH>
                <TH className="hidden text-right sm:table-cell">Open deals</TH>
                <TH className="hidden text-right lg:table-cell">Outstanding</TH>
                <TH className="hidden xl:table-cell">Owner</TH>
                <TH className="hidden xl:table-cell">Since</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const won = c.deals.filter((d) => d.stage.isWon).reduce((a, d) => a + toUsd(d.value.toNumber(), d.currency, rates), 0);
                const open = c.deals.filter((d) => !d.stage.isWon && !d.stage.isLost).length;
                const due = c.invoices.reduce((a, i) => a + toUsd(i.total.toNumber() - i.amountPaid.toNumber(), i.currency, rates), 0);
                return (
                  <TR key={c.id}>
                    <TD>
                      <Link href={`/companies/${c.id}`} className="font-semibold text-heading hover:underline">{c.name}</Link>
                      <p className="text-small text-text-muted">{c.website ?? c.email ?? "—"}</p>
                    </TD>
                    <TD className="hidden md:table-cell">{c.industry ?? "—"}</TD>
                    <TD className="hidden lg:table-cell">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</TD>
                    <NumTD>{number(c._count.contacts)}</NumTD>
                    <NumTD className="font-semibold text-heading">{won ? money(won, "USD", { compact: true }) : "—"}</NumTD>
                    <NumTD className="hidden sm:table-cell">{open || "—"}</NumTD>
                    <NumTD className={due > 0.5 ? "hidden font-semibold text-danger-text lg:table-cell" : "hidden lg:table-cell"}>{due > 0.5 ? money(due, "USD", { compact: true }) : "—"}</NumTD>
                    <TD className="hidden xl:table-cell">{c.owner ? <span className="flex items-center gap-2 whitespace-nowrap"><Avatar name={c.owner.name} size="xs" />{c.owner.name}</span> : "—"}</TD>
                    <TD className="num hidden whitespace-nowrap text-small text-text-muted xl:table-cell">{fmtDate(c.createdAt, "MMM yyyy")}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} />
      </Card>
    </>
  );
}
