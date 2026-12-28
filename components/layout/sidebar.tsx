"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "./nav";
import { useMe } from "./app-context";
import { Wordmark } from "@/components/shared/wordmark";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";
import { Avatar } from "@/components/ui/avatar";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useMe();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-6">
        <Link href="/dashboard" onClick={onNavigate} aria-label="SERPTRIX CRM home">
          <Wordmark inverse size={20} />
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto pb-4 scrollbar-thin [scrollbar-color:#1B2380_transparent]" aria-label="Main">
        {NAV.map((group) => {
          const items = group.items.filter((i) => me.access(i.module));
          if (!items.length) return null;
          return (
            <div key={group.label} className="mt-4 first:mt-1">
              <p className="px-6 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-navy-300">{group.label}</p>
              {items.map((item) => {
                const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative mx-3 my-0.5 flex h-10 items-center gap-3 rounded-md px-3 text-ui text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-text focus-visible:shadow-focus focus-visible:outline-none",
                      active &&
                        "bg-sidebar-active font-semibold text-sidebar-text before:absolute before:-left-3 before:bottom-2 before:top-2 before:w-[3px] before:rounded-r before:bg-sidebar-indicator",
                    )}
                  >
                    <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-sidebar-indicator" : "text-white/90")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
        <Avatar name={me.name} size="sm" className="bg-navy-700 ring-1 ring-white/20" />
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-white">{me.name}</p>
          <p className="truncate text-small text-navy-200">{ROLE_LABELS[me.role]}</p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-sidebar hidden w-sidebar border-r border-white/10 bg-sidebar lg:block">
      <SidebarContent />
    </aside>
  );
}
