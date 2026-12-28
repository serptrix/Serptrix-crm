import * as React from "react";
import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full border-separate border-spacing-0 text-ui", className)} {...props} />
    </div>
  );
}

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("", className)} {...props} />;
}

export function TH({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "sticky top-0 z-[1] whitespace-nowrap border-b border-line bg-surface px-4 py-3 text-left text-label uppercase text-text-muted",
        className,
      )}
      {...props}
    />
  );
}

export function TR({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("group even:bg-surface-muted hover:bg-navy-50 dark:hover:bg-surface-raised", className)} {...props} />;
}

export function TD({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("border-b border-line-subtle px-4 py-3 align-middle text-text", className)} {...props} />;
}

export function NumTD({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <TD className={cn("whitespace-nowrap text-right font-numeric tabular-nums", className)} {...props} />;
}
