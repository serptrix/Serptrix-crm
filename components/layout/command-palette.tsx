"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Building2, Contact, Handshake, Users, FolderKanban, Receipt, FileText, ArrowRight, Loader2 } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NAV } from "./nav";
import { useMe } from "./app-context";

type Result = { id: string; type: string; title: string; subtitle?: string | null; href: string };
const ICONS: Record<string, typeof Users> = {
  Lead: Users, Company: Building2, Contact: Contact, Deal: Handshake, Project: FolderKanban, Invoice: Receipt, Proposal: FileText,
};

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const me = useMe();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal });
        const data = await res.json();
        setResults(data.results ?? []);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const go = (href: string) => {
    onOpenChange(false);
    setQ("");
    router.push(href);
  };

  const groups = results.reduce<Record<string, Result[]>>((acc, r) => {
    (acc[r.type] ??= []).push(r);
    return acc;
  }, {});
  const pages = NAV.flatMap((g) => g.items).filter(
    (i) => me.access(i.module) && (!q || i.label.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-overlay bg-gray-950/55 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[12vh] z-modal w-[calc(100vw-24px)] max-w-[620px] -translate-x-1/2 overflow-hidden rounded-xl border border-line-subtle bg-surface shadow-xl focus:outline-none">
          <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Search across leads, clients and deals</DialogPrimitive.Description>
          <Command shouldFilter={false} loop>
            <CommandInput value={q} onValueChange={setQ} placeholder="Search leads, companies, contacts, deals, invoices…" autoFocus />
            <CommandList>
              {loading && (
                <div className="flex items-center gap-2 px-3 py-2 text-small text-text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
                </div>
              )}
              {!loading && q.trim().length >= 2 && results.length === 0 && pages.length === 0 && (
                <CommandEmpty>No matches for “{q}”.</CommandEmpty>
              )}
              {Object.entries(groups).map(([type, items]) => {
                const Icon = ICONS[type] ?? Users;
                return (
                  <CommandGroup key={type} heading={`${type}s`}>
                    {items.map((r) => (
                      <CommandItem key={r.type + r.id} value={r.type + r.id} onSelect={() => go(r.href)}>
                        <Icon className="h-4 w-4 text-text-muted" />
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium text-heading">{r.title}</span>
                          {r.subtitle && <span className="ml-2 text-small text-text-muted">{r.subtitle}</span>}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                );
              })}
              {pages.length > 0 && (
                <CommandGroup heading="Go to">
                  {pages.slice(0, q ? 6 : 8).map((p) => (
                    <CommandItem key={p.href} value={"page" + p.href} onSelect={() => go(p.href)}>
                      <p.icon className="h-4 w-4 text-text-muted" />
                      <span className="flex-1">{p.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
