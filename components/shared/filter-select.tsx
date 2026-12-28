"use client";
import { useQueryParams } from "@/lib/use-query";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A compact select bound to a URL param. */
export function FilterSelect({
  param, label, options, className,
}: {
  param: string;
  label: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  const { get, set } = useQueryParams();
  const value = get(param);
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      onChange={(e) => set({ [param]: e.target.value || null })}
      className={cn("h-9 w-auto min-w-[140px] text-small", value && "border-brand bg-navy-50 font-semibold text-heading dark:bg-white/10", className)}
    >
      <option value="">{label}: All</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </NativeSelect>
  );
}
