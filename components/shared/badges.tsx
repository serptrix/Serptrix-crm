import { Badge } from "@/components/ui/badge";
import { PROJECT_STATUS_LABELS } from "@/lib/constants";

export function PriorityBadge({ priority }: { priority: string }) {
  const tone = { LOW: "neutral", MEDIUM: "navy", HIGH: "warning", URGENT: "danger" }[priority] as
    | "neutral" | "navy" | "warning" | "danger";
  return <Badge tone={tone} dot>{priority[0] + priority.slice(1).toLowerCase()}</Badge>;
}

export function ProposalStatusBadge({ status }: { status: string }) {
  const tone = { DRAFT: "neutral", SENT: "info", ACCEPTED: "success", REJECTED: "danger" }[status] as "neutral" | "info" | "success" | "danger";
  return <Badge tone={tone} dot>{status[0] + status.slice(1).toLowerCase()}</Badge>;
}

export function invoiceDisplayStatus(inv: { status: string; dueDate: Date | string; total: number; amountPaid: number }) {
  if (inv.status === "CANCELLED" || inv.status === "DRAFT" || inv.status === "PAID") return inv.status;
  if (inv.amountPaid >= inv.total && inv.total > 0) return "PAID";
  if (new Date(inv.dueDate) < new Date()) return "OVERDUE";
  return inv.amountPaid > 0 ? "PARTIAL" : inv.status;
}

export function InvoiceStatusBadge({ status }: { status: string }) {
  const map: Record<string, ["neutral" | "info" | "success" | "danger" | "warning" | "navy", string]> = {
    DRAFT: ["neutral", "Draft"],
    SENT: ["info", "Due"],
    PARTIAL: ["navy", "Partially paid"],
    PAID: ["success", "Paid"],
    OVERDUE: ["danger", "Overdue"],
    CANCELLED: ["neutral", "Cancelled"],
  };
  const [tone, label] = map[status] ?? ["neutral", status];
  return <Badge tone={tone} dot>{label}</Badge>;
}

export function ProjectStatusBadge({ status }: { status: keyof typeof PROJECT_STATUS_LABELS }) {
  const tone = { NOT_STARTED: "neutral", IN_PROGRESS: "info", ON_HOLD: "warning", COMPLETED: "success", CANCELLED: "neutral" }[status] as
    | "neutral" | "info" | "warning" | "success";
  return <Badge tone={tone} dot>{PROJECT_STATUS_LABELS[status]}</Badge>;
}

export function TaskStatusBadge({ status, overdue }: { status: string; overdue?: boolean }) {
  if (overdue && status !== "DONE") return <Badge tone="danger" dot>Overdue</Badge>;
  const map: Record<string, ["neutral" | "info" | "success", string]> = {
    TODO: ["neutral", "To do"],
    IN_PROGRESS: ["info", "In progress"],
    DONE: ["success", "Done"],
  };
  const [tone, label] = map[status] ?? ["neutral", status];
  return <Badge tone={tone} dot>{label}</Badge>;
}
