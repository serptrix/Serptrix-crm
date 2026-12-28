import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { invoiceScope } from "@/lib/scope";
import { invoiceStatusWhere } from "@/lib/invoices-server";
import { csvResponse, toCsv } from "@/lib/csv";
import { audit } from "@/lib/audit";

export const GET = route({ module: "invoices", action: "export" }, async ({ user, req }) => {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q");
  const like = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const rows = await prisma.invoice.findMany({
    where: { AND: [invoiceScope(user), invoiceStatusWhere(sp.get("status") ?? undefined), like ? { OR: [{ number: like }, { company: { name: like } }] } : {}, sp.get("currency") ? { currency: sp.get("currency")! } : {}] },
    orderBy: { issueDate: "desc" },
    include: { company: { select: { name: true } }, project: { select: { name: true } } },
  });
  const today = new Date();
  const csv = toCsv(
    ["Number", "Client", "Project", "Status", "Currency", "Subtotal", "Discount", "Tax", "Total", "Paid", "Balance", "Issue date", "Due date", "Overdue"],
    rows.map((i) => {
      const total = i.total.toNumber(), paid = i.amountPaid.toNumber();
      const overdue = (i.status === "SENT" || i.status === "PARTIAL") && i.dueDate < today;
      return [i.number, i.company?.name, i.project?.name, overdue ? "OVERDUE" : i.status, i.currency, i.subtotal.toNumber(), i.discountAmount.toNumber(), i.taxAmount.toNumber(), total, paid, Math.max(0, total - paid), format(i.issueDate, "yyyy-MM-dd"), format(i.dueDate, "yyyy-MM-dd"), overdue ? "Yes" : "No"];
    }),
  );
  await audit(user.id, "EXPORT", "Invoice", null, `Exported ${rows.length} invoices`);
  return csvResponse(`invoices-${format(today, "yyyy-MM-dd")}.csv`, csv);
});
