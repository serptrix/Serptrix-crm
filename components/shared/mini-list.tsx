import Link from "next/link";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import type { LucideIcon } from "lucide-react";

/** Compact linked list for related records on detail pages. */
export function MiniList({
  items, empty, icon,
}: {
  items: { id: string; href: string; title: React.ReactNode; meta?: React.ReactNode; right?: React.ReactNode; badge?: React.ReactNode }[];
  empty: string;
  icon?: LucideIcon;
}) {
  if (!items.length) return <EmptyState icon={icon} title={empty} className="py-8" />;
  return (
    <ul className="grid gap-2">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={i.href} className={cn("flex flex-wrap items-center gap-3 rounded-md border border-line-subtle px-3 py-2.5 hover:border-line-navy hover:bg-navy-50/40 dark:hover:bg-white/5")}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-ui font-medium text-heading">{i.title}</p>
              {i.meta && <p className="truncate text-small text-text-muted">{i.meta}</p>}
            </div>
            {i.badge}
            {i.right && <span className="num text-ui font-semibold text-heading">{i.right}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
