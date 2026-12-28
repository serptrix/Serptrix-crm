"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { CompanyPicker, type PickedCompany } from "@/components/shared/company-picker";
import { LogActivity } from "./log-activity";

/** Log an activity that isn't started from a record page (optionally against a client company). */
export function LogActivityButton() {
  const [open, setOpen] = useState(false);
  const [company, setCompany] = useState<PickedCompany | null>(null);
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> Log activity</Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setCompany(null); }}>
        <DialogContent size="lg">
          <DialogHeader title="Log activity" description="Tip: log calls from the lead or deal page so they appear on its timeline." />
          <DialogBody className="grid gap-4">
            <Field label="Client company (optional)">
              <CompanyPicker value={company?.id} label={company?.name} onChange={setCompany} placeholder="Not linked to a company" />
            </Field>
            <LogActivity key={company?.id ?? "none"} links={company ? { companyId: company.id, contactId: company.contacts[0]?.id } : {}} onDone={() => setOpen(false)} />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
