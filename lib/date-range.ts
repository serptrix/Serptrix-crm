import { endOfDay, startOfDay, startOfMonth, startOfQuarter, startOfYear, subDays, subMonths, endOfMonth, format } from "date-fns";

export const RANGE_PRESETS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "lastmonth", label: "Last month" },
  { value: "quarter", label: "This quarter" },
  { value: "90d", label: "Last 90 days" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom range" },
] as const;

export function resolveRange(sp: { range?: string; from?: string; to?: string }, fallback = "30d") {
  const now = new Date();
  const range = sp.range ?? (sp.from || sp.to ? "custom" : fallback);
  let from: Date;
  let to = endOfDay(now);
  switch (range) {
    case "today": from = startOfDay(now); break;
    case "7d": from = startOfDay(subDays(now, 6)); break;
    case "month": from = startOfMonth(now); break;
    case "lastmonth": from = startOfMonth(subMonths(now, 1)); to = endOfMonth(subMonths(now, 1)); break;
    case "quarter": from = startOfQuarter(now); break;
    case "90d": from = startOfDay(subDays(now, 89)); break;
    case "year": from = startOfYear(now); break;
    case "custom":
      from = sp.from ? startOfDay(new Date(sp.from)) : startOfDay(subDays(now, 29));
      to = sp.to ? endOfDay(new Date(sp.to)) : endOfDay(now);
      break;
    default: from = startOfDay(subDays(now, 29));
  }
  const label = range === "custom" ? `${format(from, "d MMM yyyy")} – ${format(to, "d MMM yyyy")}` : RANGE_PRESETS.find((p) => p.value === range)?.label ?? "Last 30 days";
  return { range, from, to, label };
}
