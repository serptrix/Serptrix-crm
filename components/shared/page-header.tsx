import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  className,
  breadcrumb,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  breadcrumb?: React.ReactNode;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0">
        {breadcrumb && <div className="mb-1 text-small text-text-muted">{breadcrumb}</div>}
        <h1 className="truncate font-heading text-h3 text-heading md:text-h2">{title}</h1>
        {description && <p className="mt-1 text-ui text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
