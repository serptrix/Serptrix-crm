import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SYMBOLS: Record<string, string> = { USD: "$", PKR: "Rs ", GBP: "£", AED: "AED " };

export function money(value: number | null | undefined, currency = "USD", opts: { compact?: boolean } = {}) {
  const v = Number(value ?? 0);
  const symbol = SYMBOLS[currency] ?? `${currency} `;
  if (opts.compact && Math.abs(v) >= 1000) {
    const formatted = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
    return `${symbol}${formatted}`;
  }
  return `${symbol}${new Intl.NumberFormat("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v)}`;
}

export function number(value: number | null | undefined, digits = 0) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(Number(value ?? 0));
}

export function pct(value: number, digits = 1) {
  return `${(Number.isFinite(value) ? value : 0).toFixed(digits)}%`;
}

export function toDate(d: Date | string | null | undefined) {
  if (!d) return null;
  return typeof d === "string" ? new Date(d) : d;
}

export function fmtDate(d: Date | string | null | undefined, pattern = "d MMM yyyy") {
  const date = toDate(d);
  return date ? format(date, pattern) : "—";
}

export function fmtDateTime(d: Date | string | null | undefined) {
  return fmtDate(d, "d MMM yyyy, h:mm a");
}

export function relDay(d: Date | string | null | undefined) {
  const date = toDate(d);
  if (!date) return "—";
  if (isToday(date)) return `Today, ${format(date, "h:mm a")}`;
  if (isTomorrow(date)) return `Tomorrow, ${format(date, "h:mm a")}`;
  if (isYesterday(date)) return `Yesterday, ${format(date, "h:mm a")}`;
  return format(date, "d MMM, h:mm a");
}

export function ago(d: Date | string | null | undefined) {
  const date = toDate(d);
  if (!date) return "—";
  // Under a minute reads "just now" so server and browser render the same text
  if (Math.abs(Date.now() - date.getTime()) < 60_000) return "just now";
  return `${formatDistanceToNowStrict(date, { roundingMethod: "floor" })} ago`;
}

export function initials(name?: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Value for <input type="datetime-local"> */
export function toInputDateTime(d: Date | string | null | undefined) {
  const date = toDate(d);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
}

/** Value for <input type="date"> */
export function toInputDate(d: Date | string | null | undefined) {
  const date = toDate(d);
  return date ? format(date, "yyyy-MM-dd") : "";
}

export function contactName(c: { firstName: string; lastName?: string | null } | null | undefined) {
  if (!c) return "";
  return [c.firstName, c.lastName].filter(Boolean).join(" ");
}

export function enumLabel(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}
