"use client";
import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { Menu, Search, Plus, Moon, Sun, LogOut, Settings, UserRound } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { ROLE_LABELS } from "@/lib/constants";
import { useMe } from "./app-context";
import { SidebarContent } from "./sidebar";
import { CommandPalette } from "./command-palette";
import { NotificationBell } from "./notification-bell";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";

export function Topbar() {
  const me = useMe();
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  return (
    <header className="sticky top-0 z-topbar flex h-16 items-center gap-2 border-b border-[var(--topbar-border)] bg-[var(--topbar-bg)] px-3 sm:gap-3 sm:px-6">
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Trigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
            <Menu className="!h-5 !w-5" />
          </Button>
        </DialogPrimitive.Trigger>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-overlay bg-gray-950/55 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-modal w-[272px] max-w-[85vw] bg-sidebar shadow-xl focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation</DialogPrimitive.Description>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md border border-line-strong bg-surface-muted px-3 text-left text-ui text-text-subtle hover:border-line-navy focus-visible:shadow-focus focus-visible:outline-none sm:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0 text-text-muted" />
        <span className="truncate">Search leads, clients, deals…</span>
        <kbd className="ml-auto hidden rounded border border-line bg-surface px-1.5 py-0.5 font-numeric text-[11px] text-text-muted sm:inline">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {me.write("leads") && (
          <Button variant="accent" onClick={() => setAddOpen(true)} className="px-3 sm:px-4">
            <Plus />
            <span className="hidden sm:inline">Add Lead</span>
          </Button>
        )}
        <Tooltip content={resolvedTheme === "dark" ? "Light mode" : "Dark mode"}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle dark mode"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </Tooltip>
        <NotificationBell />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-full focus-visible:shadow-focus focus-visible:outline-none" aria-label="Open user menu">
              <Avatar name={me.name} size="md" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60">
            <DropdownMenuLabel className="normal-case tracking-normal">
              <span className="block text-ui font-semibold text-heading">{me.name}</span>
              <span className="block truncate text-small font-normal text-text-muted">{me.email}</span>
              <span className="mt-1 block text-small font-normal text-text-muted">{ROLE_LABELS[me.role]}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile"><UserRound /> Profile & notifications</Link>
            </DropdownMenuItem>
            {me.access("settings") && (
              <DropdownMenuItem asChild>
                <Link href="/settings"><Settings /> Settings</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/login" })}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      {me.write("leads") && <LeadFormDialog open={addOpen} onOpenChange={setAddOpen} />}
    </header>
  );
}
