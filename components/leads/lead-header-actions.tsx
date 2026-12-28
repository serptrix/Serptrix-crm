"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, Trash2, Handshake, CalendarPlus, Check, MoreHorizontal, MessageCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import type { StageTone } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/shared/field";
import { useLookups, useMe } from "@/components/layout/app-context";
import { LeadFormDialog, type LeadFormValues } from "./lead-form-dialog";
import { LostReasonDialog } from "./lost-reason-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { api, useAction } from "@/lib/client";
import { STAGE_TONE_CLASSES } from "@/lib/constants";
import { cn, toInputDate } from "@/lib/utils";
import { addDays } from "date-fns";

type Props = {
  lead: LeadFormValues & { id: string; name: string; company?: string | null; budget?: number | null; budgetCurrency?: string; stageId: string; convertedAt: Date | null; whatsapp?: string | null; phone?: string | null; serviceName?: string | null };
  dealId?: string | null;
};

export function LeadHeaderActions({ lead, dealId }: Props) {
  const router = useRouter();
  const me = useMe();
  const { run, pending } = useAction();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [convert, setConvert] = useState(false);
  const [follow, setFollow] = useState(false);
  const wa = (lead.whatsapp ?? lead.phone)?.replace(/\D/g, "");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {wa && (
        <Button variant="secondary" asChild>
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
        </Button>
      )}
      <Button variant="secondary" onClick={() => setFollow(true)}><CalendarPlus /> Follow-up</Button>
      {lead.convertedAt && dealId ? (
        <Button variant="secondary" asChild><Link href={`/deals/${dealId}`}><Handshake /> View deal</Link></Button>
      ) : (
        me.write("deals") && <Button variant="accent" onClick={() => setConvert(true)}><Handshake /> Convert to Client + Deal</Button>
      )}
      <Button variant="secondary" onClick={() => setEdit(true)}><Pencil /> Edit</Button>
      {me.can("delete") && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem destructive onSelect={() => setDel(true)}><Trash2 /> Move to trash</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <LeadFormDialog open={edit} onOpenChange={setEdit} lead={lead} />
      <TaskFormDialog open={follow} onOpenChange={setFollow} links={{ leadId: lead.id }} defaultTitle={`Follow up with ${lead.name}`} />
      <ConvertDialog open={convert} onOpenChange={setConvert} lead={lead} />
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Move ${lead.name} to trash?`}
        description="You can restore it from Trash later."
        confirmLabel="Move to trash"
        loading={pending}
        onConfirm={async () => {
          const ok = await run(() => api(`/api/leads/${lead.id}`, { method: "DELETE" }), { success: "Lead moved to trash", refresh: false });
          if (ok) router.push("/leads");
        }}
      />
    </div>
  );
}

const convertSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required"),
  contactFirstName: z.string().trim().min(1, "First name is required"),
  contactLastName: z.string().optional(),
  dealTitle: z.string().trim().min(2, "Deal title is required"),
  dealValue: z.coerce.number({ invalid_type_error: "Enter the deal value" }).positive("Enter the deal value"),
  currency: z.enum(["USD", "PKR", "GBP", "AED"]),
  expectedCloseDate: z.string().optional(),
  stageId: z.string().min(1),
});

function ConvertDialog({ open, onOpenChange, lead }: { open: boolean; onOpenChange: (o: boolean) => void; lead: Props["lead"] }) {
  const router = useRouter();
  const { stages } = useLookups();
  const dealStages = stages.filter((s) => !s.isLost);
  const [first, ...rest] = lead.name.split(" ");
  const { register, handleSubmit, formState } = useForm<z.input<typeof convertSchema>>({
    resolver: zodResolver(convertSchema),
    values: {
      companyName: lead.company ?? `${lead.name}`,
      contactFirstName: first,
      contactLastName: rest.join(" "),
      dealTitle: `${lead.company ?? lead.name} – ${lead.serviceName ?? "Project"}`,
      dealValue: lead.budget ?? ("" as unknown as number),
      currency: (lead.budgetCurrency ?? "USD") as "USD",
      expectedCloseDate: toInputDate(addDays(new Date(), 21)),
      stageId: (stages.find((s) => s.tone === "PROPOSAL") ?? dealStages.find((s) => s.order >= 2) ?? dealStages[0]).id,
    },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      const res = await api<{ dealId: string }>(`/api/leads/${lead.id}/convert`, { body: v });
      toast.success("Converted. Client, contact and deal created.");
      onOpenChange(false);
      router.push(`/deals/${res.dealId}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  });
  const e = formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Convert to Client + Deal" description="Creates a company, a contact and a deal from this lead. Its history moves with it." />
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Company" required error={e.companyName?.message} className="sm:col-span-2"><Input {...register("companyName")} /></Field>
            <Field label="Contact first name" required error={e.contactFirstName?.message}><Input {...register("contactFirstName")} /></Field>
            <Field label="Contact last name"><Input {...register("contactLastName")} /></Field>
            <Field label="Deal title" required error={e.dealTitle?.message} className="sm:col-span-2"><Input {...register("dealTitle")} /></Field>
            <Field label="Deal value" required error={e.dealValue?.message}>
              <div className="flex gap-2">
                <NativeSelect className="w-24 shrink-0" {...register("currency")}>{["USD", "PKR", "GBP", "AED"].map((c) => <option key={c}>{c}</option>)}</NativeSelect>
                <Input type="number" min={0} step="any" className="num" aria-invalid={!!e.dealValue} {...register("dealValue")} />
              </div>
            </Field>
            <Field label="Expected close"><Input type="date" {...register("expectedCloseDate")} /></Field>
            <Field label="Deal stage" className="sm:col-span-2">
              <NativeSelect {...register("stageId")}>{dealStages.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.probability}%)</option>)}</NativeSelect>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={formState.isSubmitting}>Convert</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Clickable stage bar; moving to Lost asks for a reason. */
export function StageStepper({ endpoint, stageId, stages, hideStages = [] }: { endpoint: string; stageId: string; hideStages?: string[]; stages: { id: string; name: string; tone: StageTone; isLost: boolean; isWon: boolean }[] }) {
  const { run } = useAction();
  const [lost, setLost] = useState(false);
  const currentIdx = stages.findIndex((s) => s.id === stageId);
  const current = stages[currentIdx];
  const move = (id: string, lostReason?: string, lostNote?: string) =>
    run(() => api(endpoint, { body: { stageId: id, lostReason, lostNote } }), { success: `Moved to ${stages.find((s) => s.id === id)?.name}` });
  const open = stages.filter((s) => !s.isLost && (!hideStages.includes(s.id) || s.id === stageId));
  const lostStage = stages.find((s) => s.isLost);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <ol className="flex flex-1 overflow-x-auto rounded-md border border-line-subtle bg-surface" aria-label="Stage">
        {open.map((s, i) => {
          const reached = !current?.isLost && stages.indexOf(s) <= currentIdx;
          const isCurrent = s.id === stageId;
          return (
            <li key={s.id} className="flex-1">
              <button
                onClick={() => !isCurrent && move(s.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex h-10 w-full min-w-[96px] items-center justify-center gap-1.5 whitespace-nowrap border-r border-line-subtle px-3 text-small font-medium transition-colors last:border-r-0",
                  reached ? cn(STAGE_TONE_CLASSES[s.tone].pill, "font-semibold") : "text-text-muted hover:bg-navy-50 hover:text-heading dark:hover:bg-white/5",
                  i === 0 && "rounded-l-md",
                )}
              >
                {reached && !isCurrent && <Check className="h-3.5 w-3.5" />}
                {s.name}
              </button>
            </li>
          );
        })}
      </ol>
      {lostStage && (
        <Button
          variant={current?.isLost ? "destructive" : "secondary"}
          onClick={() => !current?.isLost && setLost(true)}
          className="shrink-0"
        >
          {current?.isLost ? "Lost" : "Mark as Lost"}
        </Button>
      )}
      <LostReasonDialog
        open={lost}
        onOpenChange={setLost}
        onConfirm={async (reason, note) => {
          await move(lostStage!.id, reason, note);
          setLost(false);
        }}
      />
    </div>
  );
}
