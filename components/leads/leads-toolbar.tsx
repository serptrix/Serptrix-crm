"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Download, Upload, Trash2, X, KanbanSquare, Table2, Filter } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { useLookups, useMe } from "@/components/layout/app-context";
import { useAssignableUsers } from "@/components/shared/user-options";
import { useQueryParams } from "@/lib/use-query";
import { api } from "@/lib/client";
import { LEAD_FILTER_KEYS } from "@/lib/lead-filters";
import { CsvImportWizard } from "./csv-import-wizard";
import { cn } from "@/lib/utils";

type View = { id: string; name: string; filters: Record<string, string>; shared: boolean; userId: string; user: { name: string } };

export function LeadsToolbar({ mode = "table" }: { mode?: "table" | "kanban" }) {
  const lookups = useLookups();
  const me = useMe();
  const owners = useAssignableUsers("sales");
  const { params, set, get } = useQueryParams();
  const [views, setViews] = useState<View[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [shared, setShared] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const loadViews = () => api<{ views: View[] }>("/api/saved-views?module=leads").then((r) => setViews(r.views)).catch(() => undefined);
  useEffect(() => {
    loadViews();
  }, []);

  const active = LEAD_FILTER_KEYS.filter((k) => params.get(k));
  const currentFilters = Object.fromEntries(active.map((k) => [k, params.get(k)!]));
  const activeView = views.find((v) => JSON.stringify(v.filters) === JSON.stringify(currentFilters) && active.length);

  const applyView = (v: View) => set(Object.fromEntries([...LEAD_FILTER_KEYS.map((k) => [k, null]), ...Object.entries(v.filters)]));
  const clearAll = () => set(Object.fromEntries(LEAD_FILTER_KEYS.map((k) => [k, null])));

  const saveView = async () => {
    if (viewName.trim().length < 2) return toast.error("Name the view");
    try {
      await api("/api/saved-views?module=leads", { body: { name: viewName.trim(), filters: currentFilters, shared } });
      toast.success(`Saved view "${viewName.trim()}"`);
      setSaveOpen(false);
      setViewName("");
      loadViews();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const deleteView = async (v: View) => {
    try {
      await api(`/api/saved-views/${v.id}`, { method: "DELETE" });
      toast.success(`Deleted view "${v.name}"`);
      loadViews();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const exportHref = `/api/leads/export?${new URLSearchParams(Object.fromEntries([...params.entries()].filter(([k]) => k !== "page"))).toString()}`;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search name, company, email, phone…" />
        <Button variant="secondary" onClick={() => setShowFilters((s) => !s)} className="lg:hidden">
          <Filter /> Filters {active.filter((k) => k !== "q").length > 0 && <span className="num rounded-full bg-accent px-1.5 text-xs text-accent-foreground">{active.filter((k) => k !== "q").length}</span>}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary">
              <Bookmark /> {activeView ? activeView.name : "Saved views"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Saved views</DropdownMenuLabel>
            {views.length === 0 && <p className="px-2.5 py-2 text-small text-text-muted">No saved views yet.</p>}
            {views.map((v) => (
              <DropdownMenuItem key={v.id} onSelect={() => applyView(v)} className="justify-between">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{v.name}</span>
                  <span className="block truncate text-[11px] text-text-muted">{v.shared ? `Shared by ${v.user.name}` : "Only you"}</span>
                </span>
                {(v.userId === me.id || me.role === "ADMIN") && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); e.preventDefault(); deleteView(v); }}
                    className="rounded p-1 text-text-muted hover:text-danger-text"
                    aria-label={`Delete view ${v.name}`}
                  >
                    <Trash2 className="!h-3.5 !w-3.5" />
                  </button>
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!active.length} onSelect={() => setSaveOpen(true)}>
              <Bookmark /> Save current filters…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
          <DialogContent size="sm">
            <DialogHeader title="Save view" description="Saves the current filters so you can apply them in one click." />
            <DialogBody className="grid gap-4">
              <Field label="View name" required>
                <Input value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="e.g. Hot UAE leads" autoFocus onKeyDown={(e) => e.key === "Enter" && saveView()} />
              </Field>
              {me.can("viewTeam") && (
                <label className="flex items-center justify-between text-ui">
                  Share with the team <Switch checked={shared} onCheckedChange={setShared} />
                </label>
              )}
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setSaveOpen(false)}>Cancel</Button>
              <Button onClick={saveView}>Save view</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-line-strong p-0.5" role="group" aria-label="View">
            <Link href={`/leads?${params.toString()}`} className={cn("flex h-8 items-center gap-1.5 rounded px-2.5 text-small font-medium", mode === "table" ? "bg-brand text-brand-foreground" : "text-text hover:bg-navy-50 dark:hover:bg-white/5")}>
              <Table2 className="h-4 w-4" /> Table
            </Link>
            <Link href={`/pipeline?${params.toString()}`} className={cn("flex h-8 items-center gap-1.5 rounded px-2.5 text-small font-medium", mode === "kanban" ? "bg-brand text-brand-foreground" : "text-text hover:bg-navy-50 dark:hover:bg-white/5")}>
              <KanbanSquare className="h-4 w-4" /> Pipeline
            </Link>
          </div>
          {me.can("import") && (
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload /> Import
            </Button>
          )}
          {me.can("export") && (
            <Button variant="secondary" asChild>
              <a href={exportHref}><Download /> Export</a>
            </Button>
          )}
        </div>
      </div>

      <div className={cn("flex-wrap items-center gap-2", showFilters ? "flex" : "hidden lg:flex")}>
        {mode === "table" && <FilterSelect param="stage" label="Stage" options={lookups.stages.map((s) => ({ value: s.id, label: s.name }))} />}
        <FilterSelect param="source" label="Source" options={lookups.sources.map((s) => ({ value: s.id, label: s.name }))} />
        <FilterSelect param="service" label="Service" options={lookups.services.map((s) => ({ value: s.id, label: s.name }))} />
        {me.can("viewTeam") && (
          <FilterSelect
            param="owner"
            label="Owner"
            options={[{ value: "me", label: "My leads" }, { value: "unassigned", label: "Unassigned" }, ...owners.filter((u) => u.id !== me.id).map((u) => ({ value: u.id, label: u.name }))]}
          />
        )}
        <FilterSelect param="priority" label="Priority" options={["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))} />
        <div className="flex items-center gap-1.5">
          <Input type="date" aria-label="Created from" value={get("from")} onChange={(e) => set({ from: e.target.value || null })} className={cn("h-9 w-[150px] text-small", get("from") && "border-brand")} />
          <span className="text-small text-text-muted">to</span>
          <Input type="date" aria-label="Created to" value={get("to")} onChange={(e) => set({ to: e.target.value || null })} className={cn("h-9 w-[150px] text-small", get("to") && "border-brand")} />
        </div>
        {get("tag") && (
          <button onClick={() => set({ tag: null })} className="inline-flex h-9 items-center gap-1 rounded-md border border-brand bg-navy-50 px-2.5 text-small font-semibold text-heading dark:bg-white/10">
            Tag: {get("tag")} <X className="h-3.5 w-3.5" />
          </button>
        )}
        {active.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAll}>
            <X /> Clear filters
          </Button>
        )}
      </div>
      <CsvImportWizard open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
