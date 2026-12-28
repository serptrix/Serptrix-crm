"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { RecordActions } from "@/components/shared/record-actions";
import { useMe } from "@/components/layout/app-context";
import { PROJECT_STATUS_LABELS } from "@/lib/constants";
import { api, useAction } from "@/lib/client";
import { ProjectFormDialog, type ProjectValues } from "./project-form-dialog";

export function NewProjectButton() {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.write("projects")) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> New project</Button>
      <ProjectFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ProjectDetailActions({ project }: { project: ProjectValues & { id: string; name: string; status: NonNullable<ProjectValues["status"]> } }) {
  const me = useMe();
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const write = me.write("projects");
  return (
    <>
      <RecordActions onEdit={write ? () => setOpen(true) : undefined} deleteUrl={`/api/projects/${project.id}`} name={project.name} redirectTo="/projects" canDelete={me.can("delete")}>
        {write && (
          <NativeSelect
            aria-label="Project status"
            className="h-10 w-auto min-w-[150px] font-semibold"
            value={project.status}
            disabled={pending}
            onChange={(e) => run(() => api(`/api/projects/${project.id}`, { method: "PATCH", body: { status: e.target.value } }), { success: `Status set to ${PROJECT_STATUS_LABELS[e.target.value as keyof typeof PROJECT_STATUS_LABELS]}` })}
          >
            {Object.entries(PROJECT_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        )}
      </RecordActions>
      <ProjectFormDialog open={open} onOpenChange={setOpen} project={project} />
    </>
  );
}
