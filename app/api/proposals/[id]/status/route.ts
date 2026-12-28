import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { body, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { notify, managersOf } from "@/lib/notify";
import { findProposalForUser, syncDealOnSent } from "@/lib/proposals-server";

const schema = z.object({ status: z.enum(["DRAFT", "SENT", "ACCEPTED", "REJECTED"]) });

export const POST = route({ module: "proposals", write: true }, async ({ user, req, params }) => {
  const before = await findProposalForUser(user, params.id);
  const { status } = await body(req, schema);
  if (status === before.status) return { ok: true };
  const p = await prisma.proposal.update({
    where: { id: before.id },
    data: {
      status,
      sentAt: status === "SENT" ? before.sentAt ?? new Date() : status === "DRAFT" ? null : before.sentAt ?? new Date(),
      respondedAt: status === "ACCEPTED" || status === "REJECTED" ? new Date() : null,
    },
  });
  const label = status[0] + status.slice(1).toLowerCase();
  await prisma.activity.create({ data: { type: "SYSTEM", subject: `Proposal ${p.number} marked ${label.toLowerCase()}`, userId: user.id, dealId: p.dealId, companyId: p.companyId, leadId: p.leadId } });
  if (status === "SENT") await syncDealOnSent(p.dealId, user.id);
  if (status === "ACCEPTED" || status === "REJECTED") {
    await notify([p.createdById, ...(await managersOf(p.createdById))], "PROPOSAL", `Proposal ${p.number} ${label.toLowerCase()}`, { body: p.title, link: `/proposals/${p.id}`, actorId: user.id });
  }
  await audit(user.id, "UPDATE", "Proposal", p.id, `Marked proposal ${p.number} as ${label}`, { status: { from: before.status, to: status } });
  return { ok: true };
});
