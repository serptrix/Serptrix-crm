"use client";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { api, useAction } from "@/lib/client";

export type Prefs = { notifyLeadAssigned: boolean; notifyTaskDue: boolean; notifyDealWon: boolean; notifyMentions: boolean; notifyEmailDigest: boolean };

const ITEMS: { key: keyof Prefs; title: string; body: string }[] = [
  { key: "notifyLeadAssigned", title: "Lead assigned to me", body: "When someone gives you a lead or you get one from an import." },
  { key: "notifyTaskDue", title: "Follow-ups and tasks", body: "When a task is assigned to you, and reminders when it's due." },
  { key: "notifyDealWon", title: "Deals, proposals and payments", body: "Won deals, accepted or rejected proposals, and payments received." },
  { key: "notifyMentions", title: "Project updates", body: "Projects you manage or work on: status changes, milestones and new tasks." },
  { key: "notifyEmailDigest", title: "Daily email digest", body: "A morning summary of today's follow-ups and overdue tasks (needs email sending configured)." },
];

export function NotificationPrefs({ initial }: { initial: Prefs }) {
  const [prefs, setPrefs] = useState(initial);
  const { run } = useAction();
  const toggle = async (key: keyof Prefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    const ok = await run(() => api("/api/me", { method: "PATCH", body: { kind: "prefs", prefs: next } }), { success: "Notification settings saved", refresh: false });
    if (!ok) setPrefs(prefs);
  };
  return (
    <ul>
      {ITEMS.map((it) => (
        <li key={it.key} className="flex items-start justify-between gap-4 border-b border-line-subtle px-5 py-4 last:border-0">
          <label htmlFor={`pref-${it.key}`} className="min-w-0 cursor-pointer">
            <span className="block font-medium text-heading">{it.title}</span>
            <span className="block text-small text-text-muted">{it.body}</span>
          </label>
          <Switch id={`pref-${it.key}`} checked={prefs[it.key]} onCheckedChange={(c) => toggle(it.key, c)} />
        </li>
      ))}
    </ul>
  );
}
