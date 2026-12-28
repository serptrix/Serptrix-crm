import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "navy",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: "navy" | "accent" | "danger" | "success";
  href?: string;
}) {
  const iconTone = {
    navy: "bg-navy-50 text-navy-900 dark:bg-white/10 dark:text-navy-200",
    accent: "bg-accent text-accent-foreground",
    danger: "bg-danger-soft text-danger-text",
    success: "bg-success-soft text-success-text",
  }[tone];
  const inner = (
    <div className="flex h-full items-start justify-between gap-3 rounded-lg border border-line-subtle bg-surface p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="min-w-0">
        <p className="text-label uppercase text-text-muted">{label}</p>
        <p className="mt-2 truncate font-numeric text-[1.75rem] font-extrabold leading-9 tracking-[-0.02em] text-heading tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-small text-text-muted">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", iconTone)}>
          <Icon className="h-5 w-5" />
        </span>
      )}
    </div>
  );
  return href ? <Link href={href} className="block focus-visible:rounded-lg focus-visible:shadow-focus focus-visible:outline-none">{inner}</Link> : inner;
}
