"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ago, cn } from "@/lib/utils";

type N = { id: string; title: string; body?: string | null; link?: string | null; readAt?: string | null; createdAt: string; type: string };

export function NotificationBell() {
  const [items, setItems] = useState<N[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      /* offline */
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 45_000);
    return () => clearInterval(t);
  }, [load]);

  const markAll = async () => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    load();
  };
  const markOne = async (id: string) => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [id] }) });
    load();
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative">
          <Bell />
          {unread > 0 && (
            <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 font-numeric text-[10px] font-bold text-accent-foreground ring-2 ring-surface">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[360px] max-w-[calc(100vw-24px)] p-0">
        <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
          <p className="font-heading text-ui font-semibold text-heading">Notifications</p>
          {unread > 0 && (
            <button onClick={markAll} className="flex items-center gap-1 text-small font-medium text-link hover:underline">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-ui text-text-muted">You&apos;re all caught up.</p>
          ) : (
            items.map((n) => {
              const content = (
                <div className={cn("flex gap-3 border-b border-line-subtle px-4 py-3 hover:bg-navy-50 dark:hover:bg-white/5", !n.readAt && "bg-accent-soft/40")}>
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")} />
                  <div className="min-w-0 flex-1">
                    <p className="text-ui font-medium text-heading">{n.title}</p>
                    {n.body && <p className="mt-0.5 line-clamp-2 text-small text-text-muted">{n.body}</p>}
                    <p className="mt-1 text-[11px] text-text-muted">{ago(n.createdAt)}</p>
                  </div>
                </div>
              );
              return n.link ? (
                <Link key={n.id} href={n.link} onClick={() => { markOne(n.id); setOpen(false); }} className="block">
                  {content}
                </Link>
              ) : (
                <button key={n.id} onClick={() => markOne(n.id)} className="block w-full text-left">
                  {content}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
