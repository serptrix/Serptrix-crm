import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid justify-items-center gap-3 px-6 py-14 text-center", className)}>
      <div className="grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-heading">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="font-heading text-h4 text-heading">{title}</h4>
      {description && <p className="max-w-sm text-ui text-text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
