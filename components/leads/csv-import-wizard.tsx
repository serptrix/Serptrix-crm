"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { FileSpreadsheet, UploadCloud, CheckCircle2, AlertTriangle, Copy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { UserOptions } from "@/components/shared/user-options";
import { useMe } from "@/components/layout/app-context";
import { api } from "@/lib/client";
import { cn, number } from "@/lib/utils";

const FIELDS = [
  { key: "name", label: "Full name", required: true, aliases: ["name", "full name", "lead name", "contact name", "client name"] },
  { key: "firstName", label: "First name", aliases: ["first name", "firstname", "first"] },
  { key: "lastName", label: "Last name", aliases: ["last name", "lastname", "surname", "last"] },
  { key: "company", label: "Company", aliases: ["company", "company name", "organisation", "organization", "business"] },
  { key: "email", label: "Email", aliases: ["email", "e-mail", "email address", "mail"] },
  { key: "phone", label: "Phone", aliases: ["phone", "phone number", "mobile", "contact number", "tel", "cell"] },
  { key: "whatsapp", label: "WhatsApp", aliases: ["whatsapp", "whatsapp number", "wa"] },
  { key: "country", label: "Country", aliases: ["country"] },
  { key: "city", label: "City", aliases: ["city", "town"] },
  { key: "source", label: "Source", aliases: ["source", "lead source", "channel"] },
  { key: "service", label: "Service", aliases: ["service", "service interested", "interested in", "requirement"] },
  { key: "budget", label: "Budget", aliases: ["budget", "amount", "value"] },
  { key: "currency", label: "Currency", aliases: ["currency"] },
  { key: "priority", label: "Priority", aliases: ["priority"] },
  { key: "stage", label: "Stage", aliases: ["stage", "status"] },
  { key: "owner", label: "Assigned to (email or name)", aliases: ["owner", "assigned to", "assignee", "sales rep", "agent"] },
  { key: "tags", label: "Tags", aliases: ["tags", "labels"] },
  { key: "notes", label: "Notes", aliases: ["notes", "note", "comments", "description", "message"] },
] as const;

type DryRun = { total: number; valid: number; invalid: { row: number; error: string }[]; duplicates: { row: number; name: string; existing: string; reason: string }[] };

export function CsvImportWizard({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const me = useMe();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [dry, setDry] = useState<DryRun | null>(null);
  const [dupMode, setDupMode] = useState<"skip" | "update" | "create">("skip");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>("");
  const [drag, setDrag] = useState(false);

  const reset = () => {
    setStep(1); setFileName(""); setHeaders([]); setRows([]); setMapping({}); setDry(null); setResult(""); setDupMode("skip"); setOwner("");
  };

  const parse = (file: File) => {
    if (!/\.csv$/i.test(file.name)) return toast.error("Choose a .csv file");
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const hs = (res.meta.fields ?? []).filter(Boolean);
        if (!hs.length || !res.data.length) return toast.error("That file has no rows to import.");
        setFileName(file.name);
        setHeaders(hs);
        setRows(res.data);
        const guess: Record<string, string> = {};
        for (const f of FIELDS) {
          const h = hs.find((x) => (f.aliases as readonly string[]).includes(x.trim().toLowerCase()));
          if (h) guess[f.key] = h;
        }
        if (guess.firstName && !guess.name) delete guess.name;
        setMapping(guess);
        setStep(2);
      },
      error: () => toast.error("Couldn't read that file."),
    });
  };

  const mapped = useMemo(
    () => rows.map((r) => Object.fromEntries(Object.entries(mapping).filter(([, h]) => h).map(([k, h]) => [k, r[h] ?? ""]))),
    [rows, mapping],
  );
  const nameMapped = !!mapping.name || !!mapping.firstName;
  const contactMapped = !!mapping.email || !!mapping.phone || !!mapping.whatsapp;

  const check = async () => {
    setBusy(true);
    try {
      const r = await api<DryRun>("/api/leads/import", { body: { rows: mapped, dryRun: true, duplicateMode: dupMode } });
      setDry(r);
      setStep(3);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    setBusy(true);
    try {
      const r = await api<{ summary: string }>("/api/leads/import", { body: { rows: mapped, duplicateMode: dupMode, defaultOwnerId: owner || null } });
      setResult(r.summary);
      setStep(4);
      toast.success(r.summary);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const csv = "Name,Company,Email,Phone,WhatsApp,Country,City,Source,Service,Budget,Currency,Priority,Stage,Owner,Tags,Notes\nSarah Collins,Bright Dental,sarah@brightdental.com,+1 555 201 3344,,United States,Austin,Google Ads,Web Development,3500,USD,High,New,ali@serptrix.com,dental;local,Wants a new website in 6 weeks\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "serptrix-lead-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTimeout(reset, 200); }}>
      <DialogContent size="lg">
        <DialogHeader title="Import leads from CSV" description={["Upload a file", "Match your columns", "Review before importing", "Done"][step - 1]} />
        <div className="flex gap-2 px-6 pt-4" aria-hidden>
          {[1, 2, 3, 4].map((s) => (
            <span key={s} className={cn("h-1.5 flex-1 rounded-full", s <= step ? "bg-accent" : "bg-gray-100 dark:bg-white/10")} />
          ))}
        </div>
        <DialogBody>
          {step === 1 && (
            <div className="grid gap-4">
              <label
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) parse(f); }}
                className={cn("grid cursor-pointer place-items-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors", drag ? "border-brand bg-navy-50 dark:bg-white/5" : "border-line-strong hover:border-line-navy")}
              >
                <UploadCloud className="h-8 w-8 text-text-muted" />
                <span className="font-medium text-heading">Drop a CSV here or click to choose</span>
                <span className="text-small text-text-muted">Up to 5,000 rows. The first row must be column headers.</span>
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) parse(f); e.target.value = ""; }} />
              </label>
              <button type="button" onClick={downloadTemplate} className="justify-self-start text-small font-medium text-link hover:underline">
                Download a sample template
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-4">
              <div className="flex items-center gap-2 rounded-md bg-surface-muted px-3 py-2 text-small">
                <FileSpreadsheet className="h-4 w-4 text-text-muted" />
                <span className="font-medium text-heading">{fileName}</span>
                <span className="text-text-muted">· {number(rows.length)} rows · {headers.length} columns</span>
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <Field key={f.key} label={f.label} required={"required" in f && f.required && !mapping.firstName}>
                    <NativeSelect value={mapping[f.key] ?? ""} onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))} className={cn(mapping[f.key] && "border-brand")}>
                      <option value="">Don&apos;t import</option>
                      {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </NativeSelect>
                  </Field>
                ))}
              </div>
              {(!nameMapped || !contactMapped) && (
                <p role="alert" className="rounded-md bg-warning-soft px-3 py-2 text-small text-warning-text">
                  Map a name column (or first name) and at least one of email, phone or WhatsApp.
                </p>
              )}
              <div>
                <p className="mb-2 text-label uppercase text-text-muted">Preview (first 3 rows)</p>
                <div className="overflow-x-auto rounded-md border border-line-subtle">
                  <table className="w-full text-small">
                    <thead>
                      <tr>{Object.keys(mapping).filter((k) => mapping[k]).map((k) => <th key={k} className="whitespace-nowrap border-b border-line px-3 py-2 text-left text-label uppercase text-text-muted">{FIELDS.find((f) => f.key === k)?.label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {mapped.slice(0, 3).map((r, i) => (
                        <tr key={i}>{Object.keys(mapping).filter((k) => mapping[k]).map((k) => <td key={k} className="max-w-[180px] truncate whitespace-nowrap border-b border-line-subtle px-3 py-2">{r[k]}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 3 && dry && (
            <div className="grid gap-4">
              <div className="grid grid-cols-3 gap-3">
                <Stat icon={CheckCircle2} tone="success" label="Ready to import" value={dry.valid} />
                <Stat icon={Copy} tone="warning" label="Duplicates" value={dry.duplicates.length} />
                <Stat icon={AlertTriangle} tone="danger" label="Invalid rows" value={dry.invalid.length} />
              </div>
              {dry.duplicates.length > 0 && (
                <Field label="Duplicates (matched by email or phone)">
                  <NativeSelect value={dupMode} onChange={(e) => setDupMode(e.target.value as typeof dupMode)}>
                    <option value="skip">Skip duplicates</option>
                    <option value="update">Update the existing leads with new details</option>
                    <option value="create">Import them anyway as new leads</option>
                  </NativeSelect>
                </Field>
              )}
              {me.can("assign") && (
                <Field label="Assign rows with no owner to" hint="Rows with an Owner column use that person.">
                  <NativeSelect value={owner} onChange={(e) => setOwner(e.target.value)}>
                    <UserOptions empty="Leave unassigned" />
                  </NativeSelect>
                </Field>
              )}
              {(dry.duplicates.length > 0 || dry.invalid.length > 0) && (
                <div className="max-h-56 overflow-y-auto rounded-md border border-line-subtle text-small">
                  {dry.invalid.map((r) => (
                    <p key={`i${r.row}`} className="flex gap-2 border-b border-line-subtle px-3 py-2">
                      <span className="num w-14 shrink-0 text-text-muted">Row {r.row}</span>
                      <span className="text-danger-text">{r.error}</span>
                    </p>
                  ))}
                  {dry.duplicates.map((r) => (
                    <p key={`d${r.row}`} className="flex gap-2 border-b border-line-subtle px-3 py-2">
                      <span className="num w-14 shrink-0 text-text-muted">Row {r.row}</span>
                      <span className="text-text"><b>{r.name}</b> <span className="text-warning-text">{r.reason}</span> as {r.existing}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="grid place-items-center gap-3 py-8 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success-text"><CheckCircle2 className="h-7 w-7" /></span>
              <p className="font-heading text-h4 text-heading">Import finished</p>
              <p className="text-ui text-text-muted">{result}</p>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          {step === 2 && <Button variant="secondary" onClick={reset}>Choose another file</Button>}
          {step === 3 && <Button variant="secondary" onClick={() => setStep(2)}>Back to mapping</Button>}
          {step === 2 && <Button onClick={check} loading={busy} disabled={!nameMapped || !contactMapped}>Check rows</Button>}
          {step === 3 && dry && (
            <Button onClick={run} loading={busy} disabled={dry.valid === 0 && dupMode === "skip"}>
              Import {number(dry.valid + (dupMode !== "skip" ? dry.duplicates.length : 0))} leads
            </Button>
          )}
          {step === 4 && <Button onClick={() => onOpenChange(false)}>Close</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof CheckCircle2; label: string; value: number; tone: "success" | "warning" | "danger" }) {
  const cls = { success: "bg-success-soft text-success-text", warning: "bg-warning-soft text-warning-text", danger: "bg-danger-soft text-danger-text" }[tone];
  return (
    <div className="rounded-lg border border-line-subtle p-3">
      <span className={cn("grid h-8 w-8 place-items-center rounded-full", cls)}><Icon className="h-4 w-4" /></span>
      <p className="num mt-2 text-kpi-sm font-bold text-heading">{number(value)}</p>
      <p className="text-small text-text-muted">{label}</p>
    </div>
  );
}
