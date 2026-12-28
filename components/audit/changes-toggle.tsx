"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

type Change = { from?: unknown; to?: unknown } | unknown;
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

export function ChangesToggle({ changes }: { changes: Record<string, Change> }) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(changes);
  if (!entries.length) return null;
  return (
    <div className="mt-1">
      <button type="button" onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-small font-semibold text-link" aria-expanded={open}>
        {entries.length} field{entries.length === 1 ? "" : "s"} changed <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <dl className="mt-2 grid gap-1 rounded-md bg-surface-muted p-3 text-small">
          {entries.map(([k, c]) => {
            const pair = c && typeof c === "object" && ("from" in c || "to" in c) ? (c as { from?: unknown; to?: unknown }) : { to: c };
            return (
              <div key={k} className="grid grid-cols-[140px_minmax(0,1fr)] gap-2">
                <dt className="truncate font-medium text-text-muted">{k}</dt>
                <dd className="min-w-0 break-words text-text">
                  {"from" in pair && <><span className="text-text-muted line-through">{show(pair.from)}</span> → </>}
                  <span className="font-medium text-heading">{show(pair.to)}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </div>
  );
}
