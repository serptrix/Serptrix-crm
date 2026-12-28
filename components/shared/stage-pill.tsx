import type { StageTone } from "@prisma/client";
import { STAGE_TONE_CLASSES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** The one stage pill used everywhere (leads, deals, kanban, reports). Always shows the name. */
export function StagePill({ name, tone, className }: { name: string; tone: StageTone; className?: string }) {
  const t = STAGE_TONE_CLASSES[tone];
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-semibold", t.pill, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} />
      {name}
    </span>
  );
}
