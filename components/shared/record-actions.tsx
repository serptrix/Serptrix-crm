"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api, useAction } from "@/lib/client";

/** Edit button + "move to trash" menu used on detail pages. */
export function RecordActions({
  onEdit, deleteUrl, name, redirectTo, canDelete, children,
}: {
  onEdit?: () => void;
  deleteUrl: string;
  name: string;
  redirectTo: string;
  canDelete: boolean;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [del, setDel] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      {onEdit && <Button variant="secondary" onClick={onEdit}><Pencil /> Edit</Button>}
      {canDelete && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem destructive onSelect={() => setDel(true)}><Trash2 /> Move to trash</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Move ${name} to trash?`}
        description="It's hidden everywhere until restored from Trash."
        confirmLabel="Move to trash"
        loading={pending}
        onConfirm={async () => {
          const ok = await run(() => api(deleteUrl, { method: "DELETE" }), { success: `${name} moved to trash`, refresh: false });
          if (ok) {
            router.push(redirectTo);
            router.refresh();
          }
        }}
      />
    </div>
  );
}
