import "server-only";
import { prisma } from "./prisma";

/** Next sequential document number for a prefix, e.g. QT-1042. Includes trashed documents so numbers never repeat. */
export async function nextNumber(kind: "proposal" | "invoice") {
  const profile = await prisma.companyProfile.findUnique({ where: { id: 1 } });
  const prefix = (kind === "proposal" ? profile?.proposalPrefix : profile?.invoicePrefix) ?? (kind === "proposal" ? "QT" : "INV");
  const where = { number: { startsWith: `${prefix}-` } };
  const rows = kind === "proposal" ? await prisma.proposal.findMany({ where, select: { number: true } }) : await prisma.invoice.findMany({ where, select: { number: true } });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.number.slice(prefix.length + 1)) || 0), 1000);
  return `${prefix}-${max + 1}`;
}
