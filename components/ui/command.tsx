"use client";
import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export const Command = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className, ...props }, ref) => (
  <CommandPrimitive ref={ref} className={cn("flex h-full w-full flex-col overflow-hidden bg-surface", className)} {...props} />
));
Command.displayName = "Command";

export function CommandInput(props: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex items-center gap-2 border-b border-line-subtle px-4">
      <Search className="h-4 w-4 text-text-muted" />
      <CommandPrimitive.Input
        className="h-12 w-full bg-transparent text-body text-text outline-none placeholder:text-text-subtle"
        {...props}
      />
    </div>
  );
}

export const CommandList = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof CommandPrimitive.List>) => (
  <CommandPrimitive.List className={cn("max-h-[420px] overflow-y-auto p-2", className)} {...props} />
);

export const CommandEmpty = (props: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>) => (
  <CommandPrimitive.Empty className="py-10 text-center text-ui text-text-muted" {...props} />
);

export const CommandGroup = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Group>) => (
  <CommandPrimitive.Group
    className={cn("[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-label [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-text-muted", className)}
    {...props}
  />
);

export const CommandItem = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof CommandPrimitive.Item>) => (
  <CommandPrimitive.Item
    className={cn("flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-ui text-text data-[selected=true]:bg-navy-50 dark:data-[selected=true]:bg-white/5", className)}
    {...props}
  />
);
