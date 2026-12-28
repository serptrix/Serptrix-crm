"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Field } from "@/components/shared/field";
import { StagePill } from "@/components/shared/stage-pill";
import { api, useAction } from "@/lib/client";
import { money } from "@/lib/utils";

type Tone = "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";
const TONE_LABEL: Record<Tone, string> = { NEW: "Blue (new)", CONTACTED: "Indigo (contacted)", QUALIFIED: "Teal (qualified)", PROPOSAL: "Yellow (proposal)", NEGOTIATION: "Orange (negotiation)", WON: "Green (won)", LOST: "Grey (lost)" };

export type StageRow = { id: string; name: string; tone: Tone; probability: number; isWon: boolean; isLost: boolean; count: number };
export type SimpleRow = { id: string; name: string; active?: boolean; count: number };
export type ServiceRow = { id: string; name: string; description: string | null; defaultPrice: number; active: boolean; count: number };
export type CurrencyRow = { code: string; name: string; symbol: string; rateToUsd: number; active: boolean; isDefault: boolean };

function useSettingsMutations(kind: string) {
  const { run, pending } = useAction();
  return {
    pending,
    save: (id: string | null, body: unknown, success: string) =>
      run(() => api(id ? `/api/settings/${kind}/${id}` : `/api/settings/${kind}`, { method: id ? "PATCH" : "POST", body }), { success }),
    move: (id: string, move: "up" | "down") => run(() => api(`/api/settings/${kind}/${id}`, { method: "PATCH", body: { move } })),
    remove: (id: string, success: string) => run(() => api(`/api/settings/${kind}/${id}`, { method: "DELETE" }), { success }),
  };
}

function RowShell({ children, actions }: { children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-subtle px-4 py-3 last:border-0 sm:flex-nowrap sm:px-5">
      <div className="flex min-w-[200px] flex-1 flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">{actions}</div>
    </li>
  );
}

function MoveButtons({ onMove, first, last, disabled }: { onMove: (d: "up" | "down") => void; first: boolean; last: boolean; disabled?: boolean }) {
  return (
    <>
      <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={first || disabled} onClick={() => onMove("up")}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={last || disabled} onClick={() => onMove("down")}><ArrowDown /></Button>
    </>
  );
}

function ListHeader({ title, description, onAdd, addLabel }: { title: string; description: string; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
      <div>
        <h2 className="text-h4 font-semibold text-heading">{title}</h2>
        <p className="mt-0.5 max-w-2xl text-small text-text-muted">{description}</p>
      </div>
      {onAdd && <Button size="sm" onClick={onAdd}><Plus /> {addLabel}</Button>}
    </div>
  );
}

/* ───────────── Pipeline stages ───────────── */
export function StagesSettings({ rows }: { rows: StageRow[] }) {
  const m = useSettingsMutations("stages");
  const [edit, setEdit] = useState<StageRow | "new" | null>(null);
  const [del, setDel] = useState<StageRow | null>(null);
  const [form, setForm] = useState({ name: "", tone: "QUALIFIED" as Tone, probability: "30" });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (edit === "new") setForm({ name: "", tone: "QUALIFIED", probability: "30" });
    else if (edit) setForm({ name: edit.name, tone: edit.tone, probability: String(edit.probability) });
    setErr(null);
  }, [edit]);
  const closing = edit && edit !== "new" && (edit.isWon || edit.isLost);
  const submit = async () => {
    if (form.name.trim().length < 2) return setErr("Name is required");
    const p = Number(form.probability);
    if (!(p >= 0 && p <= 100)) return setErr("Probability must be 0 to 100");
    const res = await m.save(edit === "new" ? null : edit!.id, { ...form, probability: p }, edit === "new" ? `Stage “${form.name}” added` : "Stage updated");
    if (res) setEdit(null);
  };
  return (
    <>
      <ListHeader title="Pipeline stages" description="Used by leads, deals and the kanban board. Probability sets a deal's weighted value. Won and Lost always close the pipeline." onAdd={() => setEdit("new")} addLabel="Add stage" />
      <ul>
        {rows.map((s, i) => (
          <RowShell
            key={s.id}
            actions={
              <>
                {!s.isWon && !s.isLost && <MoveButtons first={i === 0} last={!!rows[i + 1] && (rows[i + 1].isWon || rows[i + 1].isLost)} disabled={m.pending} onMove={(d) => m.move(s.id, d)} />}
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setEdit(s)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${s.name}`} disabled={s.isWon || s.isLost} onClick={() => setDel(s)}><Trash2 /></Button>
              </>
            }
          >
            <span className="num w-5 text-small text-text-muted">{i + 1}</span>
            <StagePill name={s.name} tone={s.tone} />
            <span className="num text-small text-text-muted">{s.probability}% probability</span>
            <span className="text-small text-text-muted">· {s.count} records</span>
            {(s.isWon || s.isLost) && <Badge tone="neutral">Closing stage</Badge>}
          </RowShell>
        ))}
      </ul>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent size="sm">
          <DialogHeader title={edit === "new" ? "Add pipeline stage" : "Edit stage"} description={edit === "new" ? "New stages are added just before Won and Lost. Use the arrows to reorder." : undefined} />
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="flex min-h-0 flex-col">
            <DialogBody className="grid gap-4">
              <Field label="Stage name" required error={err ?? undefined}><Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Colour" hint={closing ? "Closing stages keep their colour." : undefined}>
                <NativeSelect disabled={!!closing} value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value as Tone })}>
                  {(Object.keys(TONE_LABEL) as Tone[]).filter((t) => closing || (t !== "WON" && t !== "LOST")).map((t) => <option key={t} value={t}>{TONE_LABEL[t]}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Win probability (%)" hint={closing ? "Fixed at 100% for Won and 0% for Lost." : "Used for the weighted pipeline."}>
                <Input type="number" min={0} max={100} className="num" disabled={!!closing} value={form.probability} onChange={(e) => setForm({ ...form, probability: e.target.value })} />
              </Field>
              <div className="rounded-md bg-surface-muted p-3 text-small text-text-muted">Preview: <StagePill name={form.name || "Stage"} tone={form.tone} className="ml-1" /></div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
              <Button type="submit" loading={m.pending}>{edit === "new" ? "Add stage" : "Save stage"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete stage “${del?.name}”?`}
        description={del?.count ? `${del.count} leads or deals are in this stage. Move them first, or the delete will be refused.` : "No records use this stage. This can't be undone."}
        loading={m.pending}
        onConfirm={async () => { if (del && (await m.remove(del.id, `Stage “${del.name}” deleted`))) setDel(null); }}
      />
    </>
  );
}

/* ───────────── Lead sources / lost reasons (name-only lists) ───────────── */
export function SimpleListSettings({ kind, rows, title, description, noun, toggle }: { kind: "sources" | "lost-reasons"; rows: SimpleRow[]; title: string; description: string; noun: string; toggle?: boolean }) {
  const m = useSettingsMutations(kind);
  const [edit, setEdit] = useState<SimpleRow | "new" | null>(null);
  const [del, setDel] = useState<SimpleRow | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setName(edit && edit !== "new" ? edit.name : ""); setErr(null); }, [edit]);
  const submit = async () => {
    if (name.trim().length < 2) return setErr("Name is required");
    const row = edit !== "new" ? edit : null;
    const res = await m.save(row?.id ?? null, { name, ...(toggle ? { active: row?.active ?? true } : {}) }, row ? `${noun} renamed` : `${noun} “${name}” added`);
    if (res) setEdit(null);
  };
  return (
    <>
      <ListHeader title={title} description={description} onAdd={() => setEdit("new")} addLabel={`Add ${noun.toLowerCase()}`} />
      <ul>
        {rows.map((r, i) => (
          <RowShell
            key={r.id}
            actions={
              <>
                <MoveButtons first={i === 0} last={i === rows.length - 1} disabled={m.pending} onMove={(d) => m.move(r.id, d)} />
                {toggle && (
                  <Switch
                    className="mx-2"
                    aria-label={`${r.active ? "Turn off" : "Turn on"} ${r.name}`}
                    checked={r.active}
                    onCheckedChange={(c) => m.save(r.id, { name: r.name, active: c }, c ? `${r.name} turned on` : `${r.name} turned off`)}
                  />
                )}
                <Button variant="ghost" size="icon-sm" aria-label={`Rename ${r.name}`} onClick={() => setEdit(r)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.name}`} onClick={() => setDel(r)}><Trash2 /></Button>
              </>
            }
          >
            <span className={`font-medium ${r.active === false ? "text-text-muted line-through" : "text-heading"}`}>{r.name}</span>
            <span className="text-small text-text-muted">{r.count} {kind === "sources" ? "leads" : "lost records"}</span>
            {r.active === false && <Badge tone="neutral">Off</Badge>}
          </RowShell>
        ))}
      </ul>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent size="sm">
          <DialogHeader title={edit === "new" ? `Add ${noun.toLowerCase()}` : `Rename ${noun.toLowerCase()}`} description={kind === "lost-reasons" && edit !== "new" ? "Leads and deals with the old name are updated too." : undefined} />
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="flex min-h-0 flex-col">
            <DialogBody><Field label="Name" required error={err ?? undefined}><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field></DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
              <Button type="submit" loading={m.pending}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete “${del?.name}”?`}
        description={del?.count && kind === "sources" ? "Leads use this source, so it can't be deleted. Turn it off instead to hide it from new leads." : kind === "lost-reasons" ? "It will no longer be offered when marking something lost. Existing records keep their reason text." : "This can't be undone."}
        loading={m.pending}
        onConfirm={async () => { if (del && (await m.remove(del.id, `“${del.name}” deleted`))) setDel(null); }}
      />
    </>
  );
}

/* ───────────── Services ───────────── */
export function ServicesSettings({ rows, currency }: { rows: ServiceRow[]; currency: string }) {
  const m = useSettingsMutations("services");
  const [edit, setEdit] = useState<ServiceRow | "new" | null>(null);
  const [del, setDel] = useState<ServiceRow | null>(null);
  const [form, setForm] = useState({ name: "", description: "", defaultPrice: "0" });
  const [err, setErr] = useState<{ name?: string; price?: string }>({});
  useEffect(() => {
    setForm(edit && edit !== "new" ? { name: edit.name, description: edit.description ?? "", defaultPrice: String(edit.defaultPrice) } : { name: "", description: "", defaultPrice: "0" });
    setErr({});
  }, [edit]);
  const submit = async () => {
    const e: typeof err = {};
    if (form.name.trim().length < 2) e.name = "Name is required";
    if (!(Number(form.defaultPrice) >= 0) || form.defaultPrice === "") e.price = "Enter a price of 0 or more";
    setErr(e);
    if (Object.keys(e).length) return;
    const row = edit !== "new" ? edit : null;
    const res = await m.save(row?.id ?? null, { ...form, defaultPrice: Number(form.defaultPrice), active: row?.active ?? true }, row ? "Service updated" : `Service “${form.name}” added`);
    if (res) setEdit(null);
  };
  return (
    <>
      <ListHeader title="Services" description="What you sell. Used on leads and deals, and the default price fills in proposal line items." onAdd={() => setEdit("new")} addLabel="Add service" />
      <ul>
        {rows.map((r, i) => (
          <RowShell
            key={r.id}
            actions={
              <>
                <MoveButtons first={i === 0} last={i === rows.length - 1} disabled={m.pending} onMove={(d) => m.move(r.id, d)} />
                <Switch className="mx-2" aria-label={`${r.active ? "Turn off" : "Turn on"} ${r.name}`} checked={r.active}
                  onCheckedChange={(c) => m.save(r.id, { name: r.name, description: r.description, defaultPrice: r.defaultPrice, active: c }, c ? `${r.name} turned on` : `${r.name} turned off`)} />
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={() => setEdit(r)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.name}`} onClick={() => setDel(r)}><Trash2 /></Button>
              </>
            }
          >
            <span className="min-w-0">
              <span className={`block font-medium ${r.active ? "text-heading" : "text-text-muted line-through"}`}>{r.name}</span>
              {r.description && <span className="block truncate text-small text-text-muted">{r.description}</span>}
            </span>
            <span className="num ml-auto text-ui font-semibold text-heading">{money(r.defaultPrice, currency)}</span>
            <span className="w-24 text-right text-small text-text-muted">{r.count} uses</span>
            {!r.active && <Badge tone="neutral">Off</Badge>}
          </RowShell>
        ))}
      </ul>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent size="sm">
          <DialogHeader title={edit === "new" ? "Add service" : "Edit service"} />
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="flex min-h-0 flex-col">
            <DialogBody className="grid gap-4">
              <Field label="Name" required error={err.name}><Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label={`Default price (${currency})`} error={err.price}><Input type="number" min={0} step="any" className="num" value={form.defaultPrice} onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })} /></Field>
              <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
              <Button type="submit" loading={m.pending}>Save service</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete “${del?.name}”?`}
        description={del?.count ? "This service is used on leads, deals or proposals, so it can't be deleted. Turn it off instead." : "This can't be undone."}
        loading={m.pending}
        onConfirm={async () => { if (del && (await m.remove(del.id, `“${del.name}” deleted`))) setDel(null); }}
      />
    </>
  );
}

/* ───────────── Currencies ───────────── */
export function CurrenciesSettings({ rows }: { rows: CurrencyRow[] }) {
  const m = useSettingsMutations("currencies");
  const [rates, setRates] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.code, String(r.rateToUsd)])));
  useEffect(() => setRates(Object.fromEntries(rows.map((r) => [r.code, String(r.rateToUsd)]))), [rows]);
  const saveRate = (r: CurrencyRow) => {
    const v = Number(rates[r.code]);
    if (!(v > 0)) return;
    if (v === r.rateToUsd) return;
    m.save(r.code, { name: r.name, symbol: r.symbol, rateToUsd: v, active: r.active }, `${r.code} rate saved`);
  };
  return (
    <>
      <ListHeader title="Currencies" description="Deals, proposals and invoices can use any active currency. Rates convert everything to USD for the dashboard and reports." />
      <ul>
        {rows.map((r) => {
          const v = Number(rates[r.code]);
          const invalid = !(v > 0);
          return (
            <RowShell
              key={r.code}
              actions={<Switch aria-label={`${r.active ? "Turn off" : "Turn on"} ${r.code}`} checked={r.active} disabled={r.isDefault} onCheckedChange={(c) => m.save(r.code, { name: r.name, symbol: r.symbol, rateToUsd: r.rateToUsd, active: c }, c ? `${r.code} turned on` : `${r.code} turned off`)} />}
            >
              <span className="num grid h-9 w-12 place-items-center rounded-md bg-navy-50 text-small font-bold text-navy-700 dark:bg-white/10 dark:text-navy-200">{r.code}</span>
              <span className="min-w-[140px]">
                <span className="block font-medium text-heading">{r.name}</span>
                <span className="block text-small text-text-muted">Symbol {r.symbol}{r.isDefault ? " · default" : ""}</span>
              </span>
              <label className="ml-auto flex items-center gap-2 text-small text-text-muted">
                1 {r.code} =
                <Input
                  aria-label={`${r.code} to USD rate`}
                  aria-invalid={invalid}
                  type="number"
                  step="any"
                  min={0}
                  disabled={r.code === "USD"}
                  className="num h-9 w-32"
                  value={rates[r.code] ?? ""}
                  onChange={(e) => setRates({ ...rates, [r.code]: e.target.value })}
                  onBlur={() => saveRate(r)}
                  onKeyDown={(e) => e.key === "Enter" && saveRate(r)}
                />
                USD
              </label>
            </RowShell>
          );
        })}
      </ul>
      <p className="border-t border-line-subtle px-5 py-3 text-small text-text-muted">Rates save when you leave the field. USD is the base currency.</p>
    </>
  );
}
