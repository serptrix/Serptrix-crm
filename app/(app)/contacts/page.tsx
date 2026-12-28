import Link from "next/link";
import { Contact as ContactIcon, Mail, Phone } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { contactScope } from "@/lib/scope";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Table, TD, TH, TR, NumTD } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { AddContactButton } from "@/components/clients/client-actions";
import { contactName, number, fmtDate } from "@/lib/utils";

export const metadata = { title: "Contacts" };
const PAGE = 30;

export default async function ContactsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("contacts");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const like = sp.q ? { contains: sp.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.ContactWhereInput = {
    AND: [contactScope(user), like ? { OR: [{ firstName: like }, { lastName: like }, { email: like }, { phone: like }, { jobTitle: like }, { company: { name: like } }] } : {}],
  };
  const [rows, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { company: { select: { id: true, name: true } }, _count: { select: { deals: { where: { deletedAt: null } } } } },
    }),
    prisma.contact.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Contacts" description={`${number(total)} people at client and prospect companies`} actions={<AddContactButton />} />
      <div className="mb-4"><SearchInput placeholder="Search name, email, phone, company…" /></div>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={ContactIcon} title={sp.q ? "No contacts match" : "No contacts yet"} description="Contacts are created when you convert a lead, or add one yourself." action={<AddContactButton />} />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Name</TH>
                <TH>Company</TH>
                <TH className="hidden md:table-cell">Email</TH>
                <TH className="hidden lg:table-cell">Phone</TH>
                <TH className="text-right">Deals</TH>
                <TH className="hidden xl:table-cell">Added</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <TR key={c.id}>
                  <TD>
                    <Link href={`/contacts/${c.id}`} className="flex items-center gap-3">
                      <Avatar name={contactName(c)} size="sm" />
                      <span>
                        <span className="block font-semibold text-heading hover:underline">{contactName(c)}</span>
                        <span className="block text-small text-text-muted">{c.jobTitle ?? "—"}</span>
                      </span>
                    </Link>
                  </TD>
                  <TD>{c.company ? <Link href={`/companies/${c.company.id}`} className="text-link hover:underline">{c.company.name}</Link> : "—"}</TD>
                  <TD className="hidden md:table-cell">{c.email ? <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 hover:text-link"><Mail className="h-3.5 w-3.5 text-text-muted" />{c.email}</a> : "—"}</TD>
                  <TD className="hidden lg:table-cell">{c.phone ? <a href={`tel:${c.phone}`} className="num flex items-center gap-1.5 whitespace-nowrap hover:text-link"><Phone className="h-3.5 w-3.5 text-text-muted" />{c.phone}</a> : "—"}</TD>
                  <NumTD>{c._count.deals || "—"}</NumTD>
                  <TD className="num hidden whitespace-nowrap text-small text-text-muted xl:table-cell">{fmtDate(c.createdAt)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} />
      </Card>
    </>
  );
}
