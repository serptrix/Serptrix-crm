import { Phone, Mail, MessageCircle, CalendarDays, StickyNote, ArrowRightLeft, Paperclip, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const MAP = {
  CALL: { icon: Phone, cls: "bg-info-soft text-info-text" },
  EMAIL: { icon: Mail, cls: "bg-navy-50 text-navy-700 dark:bg-white/10 dark:text-navy-200" },
  WHATSAPP: { icon: MessageCircle, cls: "bg-success-soft text-success-text" },
  MEETING: { icon: CalendarDays, cls: "bg-accent-soft text-heading" },
  NOTE: { icon: StickyNote, cls: "bg-warning-soft text-warning-text" },
  STAGE_CHANGE: { icon: ArrowRightLeft, cls: "bg-stage-qualified-bg text-stage-qualified" },
  FILE: { icon: Paperclip, cls: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-text-muted" },
  SYSTEM: { icon: Sparkles, cls: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-text-muted" },
} as const;

export function ActivityIcon({ type, className }: { type: keyof typeof MAP; className?: string }) {
  const { icon: Icon, cls } = MAP[type] ?? MAP.SYSTEM;
  return (
    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", cls, className)}>
      <Icon className="h-4 w-4" />
    </span>
  );
}
