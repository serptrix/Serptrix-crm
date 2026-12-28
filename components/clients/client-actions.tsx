"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/components/layout/app-context";
import { RecordActions } from "@/components/shared/record-actions";
import { CompanyFormDialog, type CompanyValues } from "./company-form-dialog";
import { ContactFormDialog, type ContactValues } from "./contact-form-dialog";

export function AddCompanyButton() {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.write("companies")) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> Add company</Button>
      <CompanyFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function AddContactButton({ companyId, companyName, variant = "primary" }: { companyId?: string; companyName?: string; variant?: "primary" | "secondary" }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.write("contacts")) return null;
  return (
    <>
      <Button variant={variant} size={variant === "secondary" ? "sm" : "md"} onClick={() => setOpen(true)}><Plus /> Add contact</Button>
      <ContactFormDialog open={open} onOpenChange={setOpen} contact={companyId ? { firstName: "", companyId, companyName } : undefined} />
    </>
  );
}

export function CompanyDetailActions({ company }: { company: CompanyValues & { id: string; name: string } }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  return (
    <>
      <RecordActions
        onEdit={me.write("companies") ? () => setOpen(true) : undefined}
        deleteUrl={`/api/companies/${company.id}`}
        name={company.name}
        redirectTo="/companies"
        canDelete={me.can("delete")}
      />
      <CompanyFormDialog open={open} onOpenChange={setOpen} company={company} />
    </>
  );
}

export function ContactDetailActions({ contact }: { contact: ContactValues & { id: string; firstName: string } }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  return (
    <>
      <RecordActions
        onEdit={me.write("contacts") ? () => setOpen(true) : undefined}
        deleteUrl={`/api/contacts/${contact.id}`}
        name={`${contact.firstName} ${contact.lastName ?? ""}`.trim()}
        redirectTo="/contacts"
        canDelete={me.can("delete")}
      />
      <ContactFormDialog open={open} onOpenChange={setOpen} contact={contact} />
    </>
  );
}
