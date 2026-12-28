"use client";
import { useEffect, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { useQueryParams } from "@/lib/use-query";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchInput({ placeholder = "Search…", param = "q", className }: { placeholder?: string; param?: string; className?: string }) {
  const { get, set, pending } = useQueryParams();
  const [value, setValue] = useState(get(param));
  const current = get(param);
  useEffect(() => setValue(current), [current]);
  useEffect(() => {
    if (value === current) return;
    const t = setTimeout(() => set({ [param]: value.trim() || null }, { replace: true }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      {pending ? (
        <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-text-muted" />
      ) : (
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
      )}
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="pl-9 pr-8" aria-label={placeholder} />
      {value && (
        <button type="button" onClick={() => setValue("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted hover:text-heading" aria-label="Clear search">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
