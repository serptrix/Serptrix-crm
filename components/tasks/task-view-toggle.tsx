"use client";
import { CalendarDays, List } from "lucide-react";
import { useQueryParams } from "@/lib/use-query";
import { cn } from "@/lib/utils";

export function TaskViewToggle() {
  const { get, set } = useQueryParams();
  const view = get("view") || "list";
  return (
    <div className="inline-flex rounded-md border border-line-strong bg-surface p-0.5" role="tablist" aria-label="Task view">
      {([["list", "List", List], ["calendar", "Calendar", CalendarDays]] as const).map(([v, label, Icon]) => (
        <button
          key={v}
          role="tab"
          aria-selected={view === v}
          onClick={() => set({ view: v === "list" ? null : v })}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-small font-semibold", view === v ? "bg-navy-900 text-white dark:bg-navy-200 dark:text-navy-900" : "text-text-muted hover:text-heading")}
        >
          <Icon className="h-4 w-4" /> {label}
        </button>
      ))}
    </div>
  );
}
