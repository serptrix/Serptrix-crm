"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { useLookups } from "@/components/layout/app-context";

/** Lost is only allowed with a reason. */
export function LostReasonDialog({
  open,
  onOpenChange,
  onConfirm,
  title = "Mark as Lost",
  count,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: (reason: string, note: string) => Promise<void> | void;
  title?: string;
  count?: number;
}) {
  const { lostReasons } = useLookups();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setReason("");
      setNote("");
      setError(undefined);
    }
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title={title} description={count && count > 1 ? `A lost reason is required for these ${count} leads.` : "A lost reason is required. It feeds the lost-reason report."} />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reason) return setError("Pick a reason");
            setBusy(true);
            await onConfirm(reason, note);
            setBusy(false);
          }}
        >
          <DialogBody className="grid gap-4">
            <Field label="Reason" required error={error}>
              <NativeSelect value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} aria-invalid={!!error} autoFocus>
                <option value="">Select a reason</option>
                {lostReasons.map((r) => <option key={r}>{r}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Note">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional detail" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" loading={busy}>Mark as Lost</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
