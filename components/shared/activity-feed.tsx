import Link from "next/link";
import type { ActivityType } from "@prisma/client";
import { ActivityIcon } from "./activity-icon";
import { ago } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import { Activity } from "lucide-react";

export type FeedItem = {
  id: string;
  type: ActivityType;
  subject: string;
  outcome?: string | null;
  occurredAt: Date;
  user?: { name: string } | null;
  lead?: { id: string; name: string } | null;
  deal?: { id: string; title: string } | null;
  company?: { id: string; name: string } | null;
};

export function ActivityFeed({ items }: { items: FeedItem[] }) {
  if (!items.length) return <EmptyState icon={Activity} title="No activity yet" description="Calls, emails and stage changes will show here." className="py-8" />;
  return (
    <ol className="grid gap-4">
      {items.map((a) => {
        const target = a.lead
          ? { href: `/leads/${a.lead.id}`, label: a.lead.name }
          : a.deal
            ? { href: `/deals/${a.deal.id}`, label: a.deal.title }
            : a.company
              ? { href: `/companies/${a.company.id}`, label: a.company.name }
              : null;
        return (
          <li key={a.id} className="flex gap-3">
            <ActivityIcon type={a.type} />
            <div className="min-w-0 flex-1">
              <p className="text-ui text-text">
                <span className="font-semibold text-heading">{a.user?.name ?? "System"}</span>{" "}
                <span className="text-text-muted">·</span> {a.subject}
                {target && (
                  <>
                    {" "}
                    <span className="text-text-muted">with</span>{" "}
                    <Link href={target.href} className="font-medium text-link hover:underline">{target.label}</Link>
                  </>
                )}
              </p>
              <p className="mt-0.5 text-small text-text-muted">
                {ago(a.occurredAt)}
                {a.outcome && <> · {a.outcome}</>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
