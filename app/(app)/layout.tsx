import { requirePage } from "@/lib/session";
import { getLookups } from "@/lib/lookups";
import { AppProvider } from "@/components/layout/app-context";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  const lookups = await getLookups();
  return (
    <AppProvider value={{ me: { id: user.id, name: user.name, email: user.email, role: user.role }, lookups }}>
      <Sidebar />
      <div className="flex min-h-dvh min-w-0 flex-col lg:pl-sidebar">
        <Topbar />
        <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-3 py-5 sm:px-6 sm:py-8">{children}</main>
      </div>
    </AppProvider>
  );
}
