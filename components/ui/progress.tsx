import { cn } from "@/lib/utils";

export function Progress({ value, className, tone = "navy" }: { value: number; className?: string; tone?: "navy" | "accent" | "success" | "warning" }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const color = { navy: "bg-brand", accent: "bg-accent", success: "bg-success", warning: "bg-warning" }[tone];
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10", className)}
    >
      <div className={cn("h-full rounded-full transition-all duration-slow", color)} style={{ width: `${v}%` }} />
    </div>
  );
}
