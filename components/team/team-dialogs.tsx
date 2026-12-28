"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MoreHorizontal, Pencil, Target, UserPlus, Power } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/shared/field";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { ROLE_LABELS } from "@/lib/constants";
import { api, useAction } from "@/lib/client";

type Role = keyof typeof ROLE_LABELS;
export type TeamMember = {
  id: string; name: string; email: string; role: Role; title: string | null; phone: string | null; active: boolean; managerId: string | null;
  dailyCallTarget: number; dailyActivityTarget: number; monthlyLeadTarget: number; monthlyRevenueTarget: number;
};

const userForm = z
  .object({
    name: z.string().trim().min(2, "Name is required"),
    email: z.string().trim().email("Enter a valid email"),
    role: z.enum(["ADMIN", "SALES_MANAGER", "SALES_EXECUTIVE", "PROJECT_MANAGER"]),
    title: z.string().optional(),
    phone: z.string().optional(),
    managerId: z.string().optional(),
    active: z.boolean(),
    password: z.string().optional(),
    isNew: z.boolean(),
  })
  .refine((v) => !v.isNew || (v.password?.length ?? 0) >= 8, { path: ["password"], message: "Set a password of at least 8 characters" })
  .refine((v) => !v.password || v.password.length >= 8, { path: ["password"], message: "At least 8 characters" });
type UV = z.infer<typeof userForm>;

export function UserFormDialog({ open, onOpenChange, member, managers, selfId }: { open: boolean; onOpenChange: (o: boolean) => void; member?: TeamMember | null; managers: { id: string; name: string }[]; selfId: string }) {
  const { run } = useAction();
  const { register, handleSubmit, reset, watch, setValue, formState } = useForm<UV>({ resolver: zodResolver(userForm) });
  useEffect(() => {
    if (open) reset({ name: member?.name ?? "", email: member?.email ?? "", role: member?.role ?? "SALES_EXECUTIVE", title: member?.title ?? "", phone: member?.phone ?? "", managerId: member?.managerId ?? "", active: member?.active ?? true, password: "", isNew: !member });
  }, [open, member, reset]);
  const e = formState.errors;
  const role = watch("role");
  const isSelf = member?.id === selfId;

  const onSubmit = handleSubmit(async ({ isNew, ...v }) => {
    const payload = { ...v, managerId: v.role === "SALES_EXECUTIVE" && v.managerId ? v.managerId : null, title: v.title || null, phone: v.phone || null };
    const res = await run(() => api(member ? `/api/users/${member.id}` : "/api/users", { method: member ? "PATCH" : "POST", body: payload }), {
      success: isNew ? `${v.name} added to the team` : "User updated",
    });
    if (res) onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={member ? `Edit ${member.name}` : "Add team member"} description={member ? undefined : "They can sign in with this email and password straight away."} />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={e.name?.message}><Input autoFocus aria-invalid={!!e.name} {...register("name")} /></Field>
            <Field label="Email" required error={e.email?.message}><Input type="email" aria-invalid={!!e.email} {...register("email")} /></Field>
            <Field label="Role" required hint={isSelf ? "You can't change your own role." : undefined}>
              <NativeSelect disabled={isSelf} {...register("role")}>{Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
            </Field>
            <Field label="Reports to" hint={role === "SALES_EXECUTIVE" ? "Their manager sees and manages their leads." : "Only sales executives report to a manager."}>
              <NativeSelect disabled={role !== "SALES_EXECUTIVE"} {...register("managerId")}>
                <option value="">No manager</option>
                {managers.filter((m) => m.id !== member?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Job title"><Input placeholder="e.g. Business Development Executive" {...register("title")} /></Field>
            <Field label="Phone"><Input {...register("phone")} /></Field>
            <Field label={member ? "Reset password" : "Password"} required={!member} error={e.password?.message} hint={member ? "Leave blank to keep their current password." : undefined}>
              <Input type="password" autoComplete="new-password" aria-invalid={!!e.password} {...register("password")} />
            </Field>
            <Field label="Account status">
              <label className="flex h-10 items-center gap-3 text-ui text-text">
                <Switch checked={watch("active")} disabled={isSelf} onCheckedChange={(c) => setValue("active", c)} />
                {watch("active") ? "Active, can sign in" : "Deactivated, can't sign in"}
              </label>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>{member ? "Save changes" : "Add member"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const num = (max: number) => z.string().refine((s) => s !== "" && Number(s) >= 0 && Number(s) <= max, `Enter 0 to ${max.toLocaleString()}`);
const targetForm = z.object({ dailyCallTarget: num(1000), dailyActivityTarget: num(1000), monthlyLeadTarget: num(100000), monthlyRevenueTarget: num(100_000_000) });
type TV = z.infer<typeof targetForm>;

export function TargetsDialog({ open, onOpenChange, member }: { open: boolean; onOpenChange: (o: boolean) => void; member: TeamMember | null }) {
  const { run } = useAction();
  const { register, handleSubmit, reset, formState } = useForm<TV>({ resolver: zodResolver(targetForm) });
  useEffect(() => {
    if (open && member) reset({ dailyCallTarget: String(member.dailyCallTarget), dailyActivityTarget: String(member.dailyActivityTarget), monthlyLeadTarget: String(member.monthlyLeadTarget), monthlyRevenueTarget: String(member.monthlyRevenueTarget) });
  }, [open, member, reset]);
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    if (!member) return;
    const res = await run(() => api(`/api/users/${member.id}/targets`, { method: "PATCH", body: v }), { success: `Targets saved for ${member.name}` });
    if (res) onOpenChange(false);
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title={`Targets · ${member?.name ?? ""}`} description="Daily targets drive the activity progress bars; monthly targets drive the dashboard and reports." />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Calls per day" error={e.dailyCallTarget?.message}><Input type="number" min={0} className="num" {...register("dailyCallTarget")} /></Field>
            <Field label="Activities per day" error={e.dailyActivityTarget?.message}><Input type="number" min={0} className="num" {...register("dailyActivityTarget")} /></Field>
            <Field label="New leads per month" error={e.monthlyLeadTarget?.message}><Input type="number" min={0} className="num" {...register("monthlyLeadTarget")} /></Field>
            <Field label="Revenue per month (USD)" error={e.monthlyRevenueTarget?.message}><Input type="number" min={0} step="any" className="num" {...register("monthlyRevenueTarget")} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>Save targets</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMemberButton({ managers, selfId }: { managers: { id: string; name: string }[]; selfId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="accent" onClick={() => setOpen(true)}><UserPlus /> Add member</Button>
      <UserFormDialog open={open} onOpenChange={setOpen} managers={managers} selfId={selfId} />
    </>
  );
}

export function MemberActions({ member, managers, selfId, canManage, canTargets }: { member: TeamMember; managers: { id: string; name: string }[]; selfId: string; canManage: boolean; canTargets: boolean }) {
  const [dlg, setDlg] = useState<"edit" | "targets" | "toggle" | null>(null);
  const { run, pending } = useAction();
  if (!canManage && !canTargets) return null;
  const toggle = async () => {
    const res = await run(() => api(`/api/users/${member.id}`, { method: "PATCH", body: { ...member, active: !member.active, password: "" } }), {
      success: member.active ? `${member.name} deactivated` : `${member.name} reactivated`,
    });
    if (res) setDlg(null);
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${member.name}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canTargets && <DropdownMenuItem onSelect={() => setDlg("targets")}><Target /> Set targets</DropdownMenuItem>}
          {canManage && <DropdownMenuItem onSelect={() => setDlg("edit")}><Pencil /> Edit member</DropdownMenuItem>}
          {canManage && member.id !== selfId && (
            <DropdownMenuItem destructive={member.active} onSelect={() => setDlg("toggle")}><Power /> {member.active ? "Deactivate" : "Reactivate"}</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <UserFormDialog open={dlg === "edit"} onOpenChange={(o) => setDlg(o ? "edit" : null)} member={member} managers={managers} selfId={selfId} />
      <TargetsDialog open={dlg === "targets"} onOpenChange={(o) => setDlg(o ? "targets" : null)} member={member} />
      <ConfirmDialog
        open={dlg === "toggle"}
        onOpenChange={(o) => setDlg(o ? "toggle" : null)}
        title={member.active ? `Deactivate ${member.name}?` : `Reactivate ${member.name}?`}
        description={member.active ? "They won't be able to sign in. Their leads, deals and history stay in place, and you can reassign their leads from the Leads page." : "They'll be able to sign in again with their existing password."}
        confirmLabel={member.active ? "Deactivate" : "Reactivate"}
        destructive={member.active}
        loading={pending}
        onConfirm={toggle}
      />
    </>
  );
}
