"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { TOO_MANY_ATTEMPTS } from "@/lib/constants";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

const DEMO = [
  ["Admin", "admin@serptrix.com"],
  ["Sales Manager", "manager@serptrix.com"],
  ["Sales Executive", "ali@serptrix.com"],
  ["Project Manager", "pm@serptrix.com"],
] as const;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    const res = await signIn("credentials", { ...values, redirect: false });
    if (!res || res.error) {
      setError(
        res?.error === TOO_MANY_ATTEMPTS
          ? "Too many failed attempts. Wait 15 minutes and try again."
          : "That email and password don't match an active account.",
      );
      return;
    }
    toast.success("Signed in");
    const next = params.get("callbackUrl");
    router.replace(next && /^\/(?![/\\])/.test(next) ? next : "/dashboard");
    router.refresh();
  });

  return (
    <>
      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
        {error && (
          <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-small text-danger-text">
            {error}
          </div>
        )}
        <Field label="Email" htmlFor="email" error={formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@serptrix.com" aria-invalid={!!formState.errors.email} {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
          <div className="relative">
            <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="pr-10" aria-invalid={!!formState.errors.password} {...register("password")} />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted hover:text-heading"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" variant="accent" size="lg" className="mt-2 w-full" loading={formState.isSubmitting}>
          Sign in
        </Button>
      </form>
      {process.env.NODE_ENV === "development" && (
        <div className="mt-8 rounded-lg border border-line-subtle bg-surface-muted p-4">
          <p className="text-label uppercase text-text-muted">Demo accounts · password Serptrix@123</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {DEMO.map(([role, email]) => (
              <button
                key={email}
                type="button"
                onClick={() => {
                  setValue("email", email);
                  setValue("password", "Serptrix@123");
                }}
                className="rounded-md border border-line bg-surface px-2.5 py-2 text-left text-small hover:border-line-navy"
              >
                <span className="block font-semibold text-heading">{role}</span>
                <span className="block truncate text-text-muted">{email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
