import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Wordmark } from "@/components/shared/wordmark";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");
  return (
    <div className="grid grid-cols-1 min-h-dvh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="flex h-[120px] items-center bg-sidebar px-6 md:h-auto md:flex-col md:items-start md:justify-between md:p-12">
        <div>
          <Wordmark inverse size={28} className="md:hidden" />
          <Wordmark inverse size={32} className="hidden md:inline-flex" />
          <p className="mt-2 hidden text-body-lg text-navy-200 md:block">Digital Growth, Engineered.</p>
        </div>
        <div className="hidden max-w-md md:block">
          <p className="font-heading text-h3 text-white">Every lead, deal and project in one place.</p>
          <p className="mt-3 text-body text-navy-200">
            Track today&apos;s leads, follow up on time, send branded proposals and invoices, and see how the team is doing.
          </p>
        </div>
        <p className="hidden text-small text-navy-200 md:block">© {new Date().getFullYear()} SERPTRIX</p>
      </aside>
      <main className="flex items-center justify-center bg-surface px-6 py-10">
        <div className="w-full max-w-sm">
          <h2 className="font-heading text-h2 text-heading">Sign in</h2>
          <p className="mt-1 text-ui text-text-muted">Use your work email and password.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
