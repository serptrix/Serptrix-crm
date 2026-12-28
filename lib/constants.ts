import type { Role, StageTone } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  SALES_MANAGER: "Sales Manager",
  SALES_EXECUTIVE: "Sales Executive",
  PROJECT_MANAGER: "Project Manager",
};

export const ROLES: Role[] = ["ADMIN", "SALES_MANAGER", "SALES_EXECUTIVE", "PROJECT_MANAGER"];

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const STAGE_TONES: StageTone[] = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];

/** Tailwind classes per stage tone, from the design system (bg / text / dot). */
export const STAGE_TONE_CLASSES: Record<StageTone, { pill: string; dot: string; bar: string }> = {
  NEW: { pill: "bg-stage-new-bg text-stage-new", dot: "bg-[#1570EF]", bar: "#1570EF" },
  CONTACTED: { pill: "bg-stage-contacted-bg text-stage-contacted", dot: "bg-[#444B97]", bar: "#444B97" },
  QUALIFIED: { pill: "bg-stage-qualified-bg text-stage-qualified", dot: "bg-[#0E6A7A]", bar: "#0E6A7A" },
  PROPOSAL: { pill: "bg-stage-proposal-bg text-stage-proposal", dot: "bg-[#FBBC03]", bar: "#FBBC03" },
  NEGOTIATION: { pill: "bg-stage-negotiation-bg text-stage-negotiation", dot: "bg-[#E8590C]", bar: "#E8590C" },
  WON: { pill: "bg-stage-won-bg text-stage-won", dot: "bg-[#0E8A5F]", bar: "#0E8A5F" },
  LOST: { pill: "bg-stage-lost-bg text-stage-lost", dot: "bg-[#939BAD]", bar: "#939BAD" },
};

export const CURRENCIES = ["USD", "PKR", "GBP", "AED"] as const;

export const ACTIVITY_OUTCOMES = [
  "Connected",
  "No answer",
  "Voicemail",
  "Interested",
  "Not interested",
  "Call back later",
  "Meeting booked",
  "Proposal requested",
  "Replied",
  "Wrong number",
] as const;

export const TASK_TYPE_LABELS = {
  FOLLOW_UP: "Follow-up",
  CALL: "Call",
  EMAIL: "Email",
  MEETING: "Meeting",
  TODO: "To-do",
} as const;

export const ACTIVITY_TYPE_LABELS = {
  CALL: "Call",
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  MEETING: "Meeting",
  NOTE: "Note",
  STAGE_CHANGE: "Stage change",
  FILE: "File",
  SYSTEM: "System",
} as const;

export const LOGGABLE_ACTIVITY_TYPES = ["CALL", "EMAIL", "WHATSAPP", "MEETING", "NOTE"] as const;

export const PAYMENT_METHOD_LABELS = {
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  PAYPAL: "PayPal",
  WISE: "Wise",
  PAYONEER: "Payoneer",
  CASH: "Cash",
  OTHER: "Other",
} as const;

export const PROJECT_STATUS_LABELS = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

/** Error code NextAuth passes to the login form when sign-in is paused after repeated failures */
export const TOO_MANY_ATTEMPTS = "TooManyAttempts";
