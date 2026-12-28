import { cn } from "@/lib/utils";

/** Plain SERPTRIX wordmark with the yellow CRM tag (navy text on yellow). */
export function Wordmark({ className, size = 20, inverse }: { className?: string; size?: number; inverse?: boolean }) {
  return (
    <span
      className={cn("inline-flex items-center font-heading font-extrabold tracking-[0.04em]", inverse ? "text-white" : "text-heading", className)}
      style={{ fontSize: size, lineHeight: 1 }}
    >
      SERPTRIX
      <span
        className="ml-[0.35em] rounded-sm bg-accent px-[0.45em] py-[0.2em] font-semibold tracking-[0.12em] text-accent-foreground"
        style={{ fontSize: size * 0.55 }}
      >
        CRM
      </span>
    </span>
  );
}
