"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Eye, Pencil, Receipt, Send, XCircle, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { RecordActions } from "@/components/shared/record-actions";
import { useMe } from "@/components/layout/app-context";
import { api, useAction } from "@/lib/client";

type Status = "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED";

export function ProposalActions({ id, number, status, hasInvoice }: { id: string; number: string; status: Status; hasInvoice: boolean }) {
  const me = useMe();
  const { run, pending } = useAction();
  const [confirm, setConfirm] = useState<Status | null>(null);
  const set = (s: Status) => run(() => api(`/api/proposals/${id}/status`, { body: { status: s } }), { success: `Proposal ${number} marked ${s.toLowerCase()}` });
  const write = me.write("proposals");
  return (
    <>
      <RecordActions deleteUrl={`/api/proposals/${id}`} name={`Proposal ${number}`} redirectTo="/proposals" canDelete={me.can("delete")}>
        <Button variant="secondary" asChild><a href={`/api/proposals/${id}/pdf`} target="_blank" rel="noopener noreferrer"><Eye /> Preview PDF</a></Button>
        <Button variant="secondary" asChild><a href={`/api/proposals/${id}/pdf?download=1`}><Download /> Download</a></Button>
        {write && status !== "ACCEPTED" && <Button variant="secondary" asChild><Link href={`/proposals/${id}/edit`}><Pencil /> Edit</Link></Button>}
        {write && status === "DRAFT" && <Button onClick={() => set("SENT")} loading={pending}><Send /> Mark as sent</Button>}
        {write && status === "SENT" && (
          <>
            <Button variant="accent" onClick={() => setConfirm("ACCEPTED")}><CheckCircle2 /> Accepted</Button>
            <Button variant="secondary" onClick={() => setConfirm("REJECTED")}><XCircle /> Rejected</Button>
          </>
        )}
        {write && (status === "ACCEPTED" || status === "REJECTED") && (
          <Button variant="ghost" onClick={() => set("SENT")} loading={pending}><Undo2 /> Reopen</Button>
        )}
        {status === "ACCEPTED" && me.write("invoices") && (
          <Button variant="accent" asChild><Link href={`/invoices/new?proposalId=${id}`}><Receipt /> {hasInvoice ? "Create another invoice" : "Create invoice"}</Link></Button>
        )}
      </RecordActions>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive={confirm === "REJECTED"}
        title={confirm === "ACCEPTED" ? `Mark ${number} as accepted?` : `Mark ${number} as rejected?`}
        description={confirm === "ACCEPTED" ? "The owner and their manager are notified. You can then raise an invoice from it." : "The owner and their manager are notified. You can reopen it later."}
        confirmLabel={confirm === "ACCEPTED" ? "Mark accepted" : "Mark rejected"}
        loading={pending}
        onConfirm={async () => {
          if (!confirm) return;
          await set(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
