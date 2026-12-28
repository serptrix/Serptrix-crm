"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { api, useAction } from "@/lib/client";

const profileSchema = z.object({ name: z.string().trim().min(2, "Name is required"), title: z.string().optional(), phone: z.string().optional() });
type PV = z.infer<typeof profileSchema>;

export function ProfileForm({ values, email }: { values: PV; email: string }) {
  const { run } = useAction();
  const { register, handleSubmit, formState, reset } = useForm<PV>({ resolver: zodResolver(profileSchema), defaultValues: values });
  const onSubmit = handleSubmit(async (v) => {
    const ok = await run(() => api("/api/me", { method: "PATCH", body: { kind: "profile", ...v } }), { success: "Profile saved" });
    if (ok) reset(v);
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
      <Field label="Full name" required error={formState.errors.name?.message}><Input aria-invalid={!!formState.errors.name} {...register("name")} /></Field>
      <Field label="Email" hint="Ask an admin to change your sign-in email."><Input value={email} disabled readOnly /></Field>
      <Field label="Job title"><Input {...register("title")} /></Field>
      <Field label="Phone"><Input {...register("phone")} /></Field>
      <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>Save profile</Button></div>
    </form>
  );
}

const pwSchema = z
  .object({ current: z.string().min(1, "Enter your current password"), next: z.string().min(8, "At least 8 characters"), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords don't match" });
type PW = z.infer<typeof pwSchema>;

export function PasswordForm() {
  const { run } = useAction();
  const { register, handleSubmit, formState, reset } = useForm<PW>({ resolver: zodResolver(pwSchema), defaultValues: { current: "", next: "", confirm: "" } });
  const e = formState.errors;
  const onSubmit = handleSubmit(async (v) => {
    const ok = await run(() => api("/api/me", { method: "PATCH", body: { kind: "password", current: v.current, next: v.next } }), { success: "Password changed", refresh: false });
    if (ok) reset();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 p-5">
      <Field label="Current password" error={e.current?.message}><Input type="password" autoComplete="current-password" aria-invalid={!!e.current} {...register("current")} /></Field>
      <Field label="New password" error={e.next?.message}><Input type="password" autoComplete="new-password" aria-invalid={!!e.next} {...register("next")} /></Field>
      <Field label="Confirm new password" error={e.confirm?.message}><Input type="password" autoComplete="new-password" aria-invalid={!!e.confirm} {...register("confirm")} /></Field>
      <div className="flex justify-end"><Button type="submit" variant="secondary" loading={formState.isSubmitting}>Change password</Button></div>
    </form>
  );
}
