"use client";
import { useState } from "react";
import type { ActivityType } from "@prisma/client";
import { Clock } from "lucide-react";
import { ActivityIcon } from "@/components/shared/activity-icon";
import { EmptyState } from "@/components/shared/empty-state";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";
import { cn, fmtDateTime, ago } from "@/lib/utils";

export type TimelineItem = {
  id: string;
  type: ActivityType;
  subject: string;
  body: string | null;
  outcome: string | null;
  nextStep: string | null;
  durationMin: number | null;
  occurredAt: Date;
  user: { name: string } | null;
};

const FILTERS: { key: string; label: string; types?: ActivityType[] }[] = [
  { key: "all", label: "All" },
  { key: "notes", label: "Notes", types: ["NOTE"] },
  { key: "calls", label: "Calls", types: ["CALL"] },
  { key: "emails", label: "Emails", types: ["EMAIL"] },
  { key: "whatsapp", label: "WhatsApp", types: ["WHATSAPP"] },
  { key: "meetings", label: "Meetings", types: ["MEETING"] },
  { key: "system", label: "Updates", types: ["STAGE_CHANGE", "SYSTEM", "FILE"] },
];

export function Timeline({ items }: { items: TimelineItem[] }) {
  const [filter, setFilter] = useState("all");
  const f = FILTERS.find((x) => x.key === filter)!;
  const shown = f.types ? items.filter((i) => f.types!.includes(i.type)) : items;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter timeline">
        {FILTERS.map((x) => {
          const count = x.types ? items.filter((i) => x.types!.includes(i.type)).length : items.length;
          return (
            <button
              key={x.key}
              role="tab"
              aria-selected={filter === x.key}
              onClick={() => setFilter(x.key)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-small",
                filter === x.key ? "border-brand bg-brand font-semibold text-brand-foreground" : "border-line text-text-muted hover:text-text",
              )}
            >
              {x.label} <span className="num opacity-70">{count}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={Clock} title="Nothing here yet" description="Logged calls, emails, notes and stage changes appear here." className="py-8" />
      ) : (
        <ol className="relative grid gap-5 before:absolute before:bottom-2 before:left-4 before:top-2 before:w-px before:bg-line-subtle">
          {shown.map((a) => (
            <li key={a.id} className="relative flex gap-3">
              <ActivityIcon type={a.type} className="relative z-[1] ring-4 ring-surface" />
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-ui">
                    <span className="font-semibold text-heading">{a.subject}</span>
                    <span className="text-text-muted"> · {ACTIVITY_TYPE_LABELS[a.type]}</span>
                  </p>
                  <time className="text-small text-text-muted" title={fmtDateTime(a.occurredAt)} dateTime={new Date(a.occurredAt).toISOString()}>
                    {ago(a.occurredAt)}
                  </time>
                </div>
                {a.body && <p className="mt-1 whitespace-pre-line text-ui text-text">{a.body}</p>}
                {(a.outcome || a.nextStep || a.durationMin) && (
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-small text-text-muted">
                    {a.outcome && <span>Outcome: <b className="font-semibold text-text">{a.outcome}</b></span>}
                    {a.nextStep && <span>Next: <b className="font-semibold text-text">{a.nextStep}</b></span>}
                    {a.durationMin ? <span className="num">{a.durationMin} min</span> : null}
                  </div>
                )}
                <p className="mt-1 text-[11px] text-text-muted">{a.user?.name ?? "System"} · {fmtDateTime(a.occurredAt)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
