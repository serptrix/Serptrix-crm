"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { RANGE_PRESETS } from "@/lib/date-range";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function DateRangeFilter({ label, fallback = "30d" }: { label: string; fallback?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const current = sp.get("range") ?? (sp.get("from") ? "custom" : fallback);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");

  const apply = (range: string, f?: string, t?: string) => {
    const params = new URLSearchParams(sp.toString());
    params.set("range", range);
    params.delete("from");
    params.delete("to");
    if (range === "custom") {
      if (f) params.set("from", f);
      if (t) params.set("to", t);
    }
    router.push(`${pathname}?${params.toString()}`);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary">
          <CalendarRange />
          <span className="max-w-[220px] truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2">
        <div className="grid">
          {RANGE_PRESETS.filter((p) => p.value !== "custom").map((p) => (
            <button
              key={p.value}
              onClick={() => apply(p.value)}
              className={cn(
                "rounded-md px-3 py-2 text-left text-ui hover:bg-navy-50 dark:hover:bg-white/5",
                current === p.value && "bg-navy-50 font-semibold text-heading dark:bg-white/10",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-2 border-t border-line-subtle p-2">
          <p className="mb-2 text-label uppercase text-text-muted">Custom range</p>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
          </div>
          <Button size="sm" className="mt-2 w-full" disabled={!from || !to || from > to} onClick={() => apply("custom", from, to)}>
            Apply range
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
