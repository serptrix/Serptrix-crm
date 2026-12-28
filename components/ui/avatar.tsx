import { cn, initials } from "@/lib/utils";

const COLORS = ["bg-navy-700", "bg-navy-500", "bg-[#0E6A7A]", "bg-[#0B6B4A]", "bg-[#B5440A]", "bg-navy-600", "bg-[#175CD3]"];

export function Avatar({ name, className, size = "md" }: { name?: string | null; className?: string; size?: "xs" | "sm" | "md" | "lg" }) {
  const hash = (name ?? "").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const dims = { xs: "h-6 w-6 text-[10px]", sm: "h-7 w-7 text-[11px]", md: "h-9 w-9 text-xs", lg: "h-12 w-12 text-sm" }[size];
  return (
    <span
      title={name ?? undefined}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-white", COLORS[hash % COLORS.length], dims, className)}
    >
      {initials(name)}
    </span>
  );
}
