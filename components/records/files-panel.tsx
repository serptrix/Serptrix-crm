"use client";
import { useRef, useState } from "react";
import { FileText, Upload, Download, Trash2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { api } from "@/lib/client";
import { MAX_FILE_BYTES, MAX_FILE_MB } from "@/lib/files";
import { ago } from "@/lib/utils";

export type FileItem = { id: string; fileName: string; size: number; mimeType: string; createdAt: Date; uploadedBy: { name: string } | null };

const size = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function FilesPanel({ files, links }: { files: FileItem[]; links: { leadId?: string; dealId?: string; companyId?: string; projectId?: string } }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<FileItem | null>(null);

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    let ok = 0;
    for (const file of Array.from(list)) {
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`${file.name} is larger than ${MAX_FILE_MB} MB.`);
        continue;
      }
      const fd = new FormData();
      fd.append("file", file);
      Object.entries(links).forEach(([k, v]) => v && fd.append(k, v));
      const res = await fetch("/api/files", { method: "POST", body: fd });
      if (res.ok) ok++;
      else toast.error((await res.json().catch(() => ({}))).error ?? `Couldn't upload ${file.name}`);
    }
    setBusy(false);
    if (ok) toast.success(`${ok} file${ok > 1 ? "s" : ""} uploaded`);
    router.refresh();
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-small text-text-muted">Proposals, briefs, contracts, screenshots. Up to {MAX_FILE_MB} MB each.</p>
        <Button variant="secondary" size="sm" onClick={() => input.current?.click()} loading={busy}>
          <Upload /> Upload
        </Button>
        <input ref={input} type="file" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
      </div>
      {files.length === 0 ? (
        <EmptyState icon={Paperclip} title="No files yet" description="Upload briefs, contracts or screenshots to keep them with this record." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-md border border-line-subtle px-3 py-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-md bg-navy-50 text-navy-700 dark:bg-white/10 dark:text-navy-200"><FileText className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-ui font-medium text-heading">{f.fileName}</p>
                <p className="text-small text-text-muted">{size(f.size)} · {f.uploadedBy?.name ?? "Unknown"} · {ago(f.createdAt)}</p>
              </div>
              <Button variant="ghost" size="icon-sm" asChild aria-label={`Download ${f.fileName}`}>
                <a href={`/api/files/${f.id}`}><Download /></a>
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setDel(f)} aria-label={`Delete ${f.fileName}`}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Delete ${del?.fileName}?`}
        description="The file is removed permanently. This can't be undone."
        confirmLabel="Delete file"
        onConfirm={async () => {
          try {
            await api(`/api/files/${del!.id}`, { method: "DELETE" });
            toast.success("File deleted");
            setDel(null);
            router.refresh();
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}
