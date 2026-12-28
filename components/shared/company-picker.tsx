"use client";
import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PickedCompany = { id: string; name: string; contacts: { id: string; firstName: string; lastName: string | null }[] };

/** Searchable company combobox (server search). */
export function CompanyPicker({
  value, label, onChange, placeholder = "Select a company", invalid,
}: {
  value: string | null | undefined;
  label?: string | null;
  onChange: (c: PickedCompany | null) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PickedCompany[]>([]);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState<string | null>(label ?? null);
  useEffect(() => setCurrent(label ?? null), [label]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const t = setTimeout(async () => {
      const res = await fetch(`/api/companies?q=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({ companies: [] }));
      setItems(data.companies ?? []);
      setLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, [q, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-invalid={invalid} className={cn(inputClass, "flex items-center justify-between gap-2 text-left")}>
          <span className={cn("truncate", !value && "text-text-subtle")}>{value ? current ?? "Selected company" : placeholder}</span>
          <span className="flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear company"
                onClick={(e) => { e.stopPropagation(); onChange(null); setCurrent(null); }}
                className="rounded p-0.5 text-text-muted hover:text-heading"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronsUpDown className="h-4 w-4 text-text-muted" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-[260px] p-0">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Search companies…" />
          <CommandList className="max-h-64">
            {loading && <div className="flex items-center gap-2 px-3 py-2 text-small text-text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</div>}
            {!loading && <CommandEmpty>No companies found.</CommandEmpty>}
            {items.map((c) => (
              <CommandItem key={c.id} value={c.id} onSelect={() => { onChange(c); setCurrent(c.name); setOpen(false); }}>
                <Check className={cn("h-4 w-4", value === c.id ? "opacity-100" : "opacity-0")} />
                <span className="truncate">{c.name}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
