"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, FileText, FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/components/layout/app-context";
import { RecordActions } from "@/components/shared/record-actions";
import { DealFormDialog, type DealValues } from "./deal-form-dialog";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";

export function NewDealButton() {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.write("deals")) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> New deal</Button>
      <DealFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function DealDetailActions({ deal, won, hasProject }: { deal: DealValues & { id: string; title: string; value?: number; currency?: string; companyId?: string; companyName?: string | null }; won: boolean; hasProject: boolean }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState(false);
  return (
    <>
      <RecordActions onEdit={me.write("deals") ? () => setOpen(true) : undefined} deleteUrl={`/api/deals/${deal.id}`} name={deal.title} redirectTo="/deals" canDelete={me.can("delete")}>
        {me.write("proposals") && (
          <Button variant="secondary" asChild><Link href={`/proposals/new?dealId=${deal.id}`}><FileText /> Create proposal</Link></Button>
        )}
        {won && !hasProject && me.write("projects") && (
          <Button variant="accent" onClick={() => setProject(true)}><FolderPlus /> Start project</Button>
        )}
      </RecordActions>
      <DealFormDialog open={open} onOpenChange={setOpen} deal={deal} />
      {me.write("projects") && (
        <ProjectFormDialog
          open={project}
          onOpenChange={setProject}
          project={{ name: deal.title, dealId: deal.id, companyId: deal.companyId ?? "", companyName: deal.companyName, budget: deal.value, currency: deal.currency as "USD", status: "NOT_STARTED" }}
        />
      )}
    </>
  );
}
