"use client";
import { useState } from "react";
import Link from "next/link";
import { Phone, Check, MessageCircle, Mail, CalendarClock, Sparkles } from "lucide-react";
import type { StageTone } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { StagePill } from "@/components/shared/stage-pill";
import { PriorityBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { LogActivity } from "@/components/activities/log-activity";
import { api, useAction } from "@/lib/client";
import { cn, money, relDay, fmtDate } from "@/lib/utils";

type L = { id: string; name: string; company: string | null; phone: string | null; whatsapp: string | null; email: string | null; budget: number | null; budgetCurrency: string; priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT"; createdAt: Date; stage: { name: string; tone: StageTone }; source: { name: string } | null; service: { name: string } | null; owner: { name: string } | null };
type T = { id: string; title: string; dueAt: Date; type: string; lead: { id: string; name: string; company: string | null; phone: string | null; whatsapp: string | null } | null; assignee: { name: string } | null };

export function TodayLeads({ leads, showOwner }: { leads: L[]; showOwner: boolean }) {
  const [logFor, setLogFor] = useState<L | null>(null);
  if (!leads.length) return <EmptyState icon={Sparkles} title="No new leads yet today" description="New leads added today will show up here." className="py-10" />;
  return (
    <>
      <ul className="divide-y divide-line-subtle">
        {leads.map((l) => (
          <li key={l.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/leads/${l.id}`} className="font-semibold text-heading hover:underline">{l.name}</Link>
                <StagePill name={l.stage.name} tone={l.stage.tone} />
                <PriorityBadge priority={l.priority} />
              </div>
              <p className="mt-0.5 truncate text-small text-text-muted">
                {[l.company, l.service?.name, l.source?.name, showOwner ? l.owner?.name ?? "Unassigned" : null].filter(Boolean).join(" · ")} · added {relDay(l.createdAt)}
              </p>
            </div>
            <span className="num text-ui font-semibold text-heading sm:w-28 sm:text-right">{l.budget ? money(l.budget, l.budgetCurrency) : "—"}</span>
            <QuickContact phone={l.phone} whatsapp={l.whatsapp} email={l.email} />
            <Button size="sm" onClick={() => setLogFor(l)}><Phone /> Log call</Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)}>
        <DialogContent>
          <DialogHeader title={`Log activity · ${logFor?.name}`} />
          <DialogBody>{logFor && <LogActivity links={{ leadId: logFor.id }} onDone={() => setLogFor(null)} />}</DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function TodayFollowUps({ tasks, showOwner }: { tasks: T[]; showOwner: boolean }) {
  const { run } = useAction();
  const [logFor, setLogFor] = useState<T | null>(null);
  const startToday = new Date(new Date().setHours(0, 0, 0, 0));
  if (!tasks.length) return <EmptyState icon={CalendarClock} title="No follow-ups due" description="You're up to date. Schedule follow-ups from any lead." className="py-10" />;
  return (
    <>
      <ul className="divide-y divide-line-subtle">
        {tasks.map((t) => {
          const overdue = new Date(t.dueAt) < startToday;
          return (
            <li key={t.id} className={cn("flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center", overdue && "bg-danger-soft/40")}>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-heading">{t.title}</p>
                <p className="mt-0.5 text-small text-text-muted">
                  <span className={cn(overdue && "font-semibold text-danger-text")}>{overdue ? `Overdue since ${fmtDate(t.dueAt, "d MMM")}` : relDay(t.dueAt)}</span>
                  {t.lead && <> · <Link href={`/leads/${t.lead.id}`} className="text-link hover:underline">{t.lead.name}</Link>{t.lead.company ? ` (${t.lead.company})` : ""}</>}
                  {showOwner && t.assignee && <> · {t.assignee.name}</>}
                </p>
              </div>
              {t.lead && <QuickContact phone={t.lead.phone} whatsapp={t.lead.whatsapp} />}
              {t.lead && <Button variant="secondary" size="sm" onClick={() => setLogFor(t)}><Phone /> Log</Button>}
              <Button size="sm" onClick={() => run(() => api(`/api/tasks/${t.id}`, { method: "PATCH", body: { status: "DONE" } }), { success: "Follow-up done" })}>
                <Check /> Done
              </Button>
            </li>
          );
        })}
      </ul>
      <Dialog open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)}>
        <DialogContent>
          <DialogHeader title={`Log activity · ${logFor?.lead?.name}`} />
          <DialogBody>{logFor?.lead && <LogActivity links={{ leadId: logFor.lead.id }} onDone={() => setLogFor(null)} />}</DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}

function QuickContact({ phone, whatsapp, email }: { phone: string | null; whatsapp: string | null; email?: string | null }) {
  const wa = (whatsapp ?? phone)?.replace(/\D/g, "");
  return (
    <div className="flex gap-1">
      {phone && <Button variant="ghost" size="icon-sm" asChild aria-label="Call"><a href={`tel:${phone}`}><Phone /></a></Button>}
      {wa && <Button variant="ghost" size="icon-sm" asChild aria-label="WhatsApp"><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><MessageCircle /></a></Button>}
      {email && <Button variant="ghost" size="icon-sm" asChild aria-label="Email"><a href={`mailto:${email}`}><Mail /></a></Button>}
    </div>
  );
}
