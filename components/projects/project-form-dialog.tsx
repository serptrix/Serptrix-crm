"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { CompanyPicker } from "@/components/shared/company-picker";
import { UserOptions } from "@/components/shared/user-options";
import { useLookups } from "@/components/layout/app-context";
import { PROJECT_STATUS_LABELS } from "@/lib/constants";
import { api, useAction } from "@/lib/client";

const schema = z
  .object({
    name: z.string().trim().min(2, "Project name is required"),
    description: z.string().optional(),
    status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]),
    startDate: z.string().optional(),
    deadline: z.string().optional(),
    budget: z.string().optional(),
    currency: z.enum(["USD", "PKR", "GBP", "AED"]),
    companyId: z.string().optional(),
    managerId: z.string().optional(),
  })
  .refine((v) => !v.startDate || !v.deadline || v.deadline >= v.startDate, { path: ["deadline"], message: "Deadline must be after the start date" })
  .refine((v) => !v.budget || Number(v.budget) >= 0, { path: ["budget"], message: "Enter a valid budget" });
type V = z.infer<typeof schema>;

export type ProjectValues = {
  id?: string;
  name?: string;
  description?: string | null;
  status?: V["status"];
  startDate?: string | null;
  deadline?: string | null;
  budget?: number | null;
  currency?: V["currency"];
  companyId?: string | null;
  companyName?: string | null;
  managerId?: string | null;
  dealId?: string | null;
};

export function ProjectFormDialog({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project?: ProjectValues | null }) {
  const router = useRouter();
  const lookups = useLookups();
  const { run } = useAction();
  const [companyName, setCompanyName] = useState<string | null>(null);
  const { register, handleSubmit, reset, control, formState } = useForm<V>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (!open) return;
    reset({
      name: project?.name ?? "",
      description: project?.description ?? "",
      status: project?.status ?? "NOT_STARTED",
      startDate: project?.startDate ?? new Date().toISOString().slice(0, 10),
      deadline: project?.deadline ?? "",
      budget: project?.budget != null ? String(project.budget) : "",
      currency: project?.currency ?? (lookups.defaultCurrency as V["currency"]),
      companyId: project?.companyId ?? "",
      managerId: project?.managerId ?? "",
    });
    setCompanyName(project?.companyName ?? null);
  }, [open, project, reset, lookups.defaultCurrency]);
  const e = formState.errors;

  const onSubmit = handleSubmit(async (v) => {
    const payload = { ...v, budget: v.budget ? Number(v.budget) : null, startDate: v.startDate || null, deadline: v.deadline || null, dealId: project?.dealId ?? null };
    const res = await run(() => api<{ id: string }>(project?.id ? `/api/projects/${project.id}` : "/api/projects", { method: project?.id ? "PATCH" : "POST", body: payload }), {
      success: project?.id ? "Project updated" : `Project created: ${v.name}`,
    });
    if (res) {
      onOpenChange(false);
      if (!project?.id) router.push(`/projects/${res.id}`);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={project?.id ? "Edit project" : "New project"} description={project?.dealId && !project.id ? "Kick off delivery for this won deal." : undefined} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Project name" required error={e.name?.message} className="sm:col-span-2"><Input autoFocus aria-invalid={!!e.name} {...register("name")} /></Field>
            <Field label="Client company">
              <Controller control={control} name="companyId" render={({ field }) => <CompanyPicker value={field.value} label={companyName} onChange={(c) => { field.onChange(c?.id ?? ""); setCompanyName(c?.name ?? null); }} />} />
            </Field>
            <Field label="Project manager"><NativeSelect {...register("managerId")}><UserOptions kind="projects" empty="Unassigned" /></NativeSelect></Field>
            <Field label="Status"><NativeSelect {...register("status")}>{Object.entries(PROJECT_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
            <Field label="Budget" error={e.budget?.message}>
              <div className="flex gap-2">
                <NativeSelect className="w-24 shrink-0" {...register("currency")}>{lookups.currencies.map((c) => <option key={c}>{c}</option>)}</NativeSelect>
                <Input type="number" min={0} step="any" className="num" {...register("budget")} />
              </div>
            </Field>
            <Field label="Start date"><Input type="date" {...register("startDate")} /></Field>
            <Field label="Deadline" error={e.deadline?.message}><Input type="date" aria-invalid={!!e.deadline} {...register("deadline")} /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea rows={4} {...register("description")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{project?.id ? "Save project" : "Create project"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
