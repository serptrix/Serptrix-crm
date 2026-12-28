"use client";
import { useTheme } from "next-themes";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart,
} from "recharts";
import { serptrixChartSeries } from "@/design-system/tailwind.serptrix";
import { money, number as fmtNum } from "@/lib/utils";

/** Serializable alternative to `format` so server components can pick a number style. */
export type ChartUnit = "number" | "usd";
const unitFormat = (unit?: ChartUnit) => (unit === "usd" ? (v: number) => money(v, "USD", { compact: true }) : undefined);

export function useSeries() {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? serptrixChartSeries.dark : serptrixChartSeries.light;
}

const YELLOW_STROKE = serptrixChartSeries.yellowStrokeOnLight;

function TooltipBox({ active, payload, label, format }: { active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: Record<string, unknown> }[]; label?: string; format?: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-subtle bg-surface px-3 py-2 text-small shadow-lg">
      {label !== undefined && <p className="mb-1 font-semibold text-heading">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-text">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-text-muted">{p.name}</span>
          <span className="num ml-auto pl-3 font-semibold">{format ? format(Number(p.value)) : fmtNum(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

const axisProps = { stroke: "var(--chart-axis)", tickLine: false, axisLine: false, fontSize: 12 } as const;

export function BarSeriesChart({
  data, xKey, bars, height = 260, format: formatProp, unit, stacked, layout = "horizontal", yWidth = 48,
}: {
  unit?: ChartUnit;
  data: Record<string, unknown>[];
  xKey: string;
  bars: { key: string; name: string; color?: string }[];
  height?: number;
  format?: (v: number) => string;
  stacked?: boolean;
  layout?: "horizontal" | "vertical";
  yWidth?: number;
}) {
  const series = useSeries();
  const format = formatProp ?? unitFormat(unit);
  const vertical = layout === "vertical";
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={layout} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid stroke="var(--chart-grid)" vertical={vertical} horizontal={!vertical} />
        {vertical ? (
          <>
            <XAxis type="number" {...axisProps} tickFormatter={(v) => (format ? format(v) : fmtNum(v))} />
            <YAxis type="category" dataKey={xKey} {...axisProps} width={yWidth} interval={0} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} {...axisProps} interval="preserveStartEnd" minTickGap={8} />
            <YAxis {...axisProps} width={yWidth} tickFormatter={(v) => (format ? format(v) : fmtNum(v))} allowDecimals={false} />
          </>
        )}
        <Tooltip cursor={{ fill: "var(--ghost-hover)" }} content={<TooltipBox format={format} />} />
        {bars.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />}
        {bars.map((b, i) => {
          const color = b.color ?? series[i % series.length];
          return (
            <Bar
              key={b.key}
              dataKey={b.key}
              name={b.name}
              fill={color}
              stroke={color === "#FBBC03" ? YELLOW_STROKE : undefined}
              strokeWidth={color === "#FBBC03" ? 1 : 0}
              stackId={stacked ? "s" : undefined}
              radius={stacked ? 0 : vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]}
              maxBarSize={44}
            />
          );
        })}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AreaSeriesChart({ unit, data, xKey, areas, height = 260, format: formatProp }: { unit?: ChartUnit; data: Record<string, unknown>[]; xKey: string; areas: { key: string; name: string }[]; height?: number; format?: (v: number) => string }) {
  const series = useSeries();
  const format = formatProp ?? unitFormat(unit);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {areas.map((a, i) => (
            <linearGradient key={a.key} id={`grad-${a.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[i]} stopOpacity={0.25} />
              <stop offset="100%" stopColor={series[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey={xKey} {...axisProps} interval="preserveStartEnd" minTickGap={12} />
        <YAxis {...axisProps} width={48} tickFormatter={(v) => (format ? format(v) : fmtNum(v))} allowDecimals={false} />
        <Tooltip content={<TooltipBox format={format} />} />
        {areas.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />}
        {areas.map((a, i) => (
          <Area key={a.key} type="monotone" dataKey={a.key} name={a.name} stroke={series[i] === "#FBBC03" ? YELLOW_STROKE : series[i]} strokeWidth={2} fill={`url(#grad-${a.key})`} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function LineSeriesChart({ unit, data, xKey, lines, height = 260, format: formatProp }: { unit?: ChartUnit; data: Record<string, unknown>[]; xKey: string; lines: { key: string; name: string }[]; height?: number; format?: (v: number) => string }) {
  const series = useSeries();
  const format = formatProp ?? unitFormat(unit);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey={xKey} {...axisProps} />
        <YAxis {...axisProps} width={56} tickFormatter={(v) => (format ? format(v) : fmtNum(v))} />
        <Tooltip content={<TooltipBox format={format} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        {lines.map((l, i) => (
          <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={series[i] === "#FBBC03" ? YELLOW_STROKE : series[i]} strokeWidth={2.5} dot={{ r: 3 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ unit, data, height = 240, format: formatProp, colors }: { unit?: ChartUnit; data: { name: string; value: number }[]; height?: number; format?: (v: number) => string; colors?: string[] }) {
  const series = useSeries();
  const format = formatProp ?? unitFormat(unit);
  // at most 5 slices + "Other" (design system rule)
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((a, b) => a + b.value, 0);
  const rows = rest > 0 ? [...top, { name: "Other", value: rest }] : top;
  const total = rows.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative w-full max-w-[220px]" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={1.5} stroke="var(--surface)" strokeWidth={2}>
              {rows.map((r, i) => (
                <Cell key={r.name} fill={r.name === "Other" ? "#B8BECB" : colors?.[i] ?? series[i % series.length]} />
              ))}
            </Pie>
            <Tooltip content={<TooltipBox format={format} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="num text-kpi-sm font-extrabold text-heading">{format ? format(total) : fmtNum(total)}</p>
            <p className="text-small text-text-muted">Total</p>
          </div>
        </div>
      </div>
      <ul className="grid w-full flex-1 gap-2">
        {rows.map((r, i) => (
          <li key={r.name} className="flex items-center gap-2 text-ui">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.name === "Other" ? "#B8BECB" : colors?.[i] ?? series[i % series.length] }} />
            <span className="truncate text-text">{r.name}</span>
            <span className="num ml-auto font-semibold text-heading">{format ? format(r.value) : fmtNum(r.value)}</span>
            <span className="num w-12 text-right text-small text-text-muted">{total ? Math.round((r.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FunnelSteps({ steps }: { steps: { name: string; value: number; color: string }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="grid gap-2">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].value : null;
        const conv = prev ? Math.round((s.value / Math.max(1, prev)) * 100) : null;
        return (
          <div key={s.name} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-ui sm:grid-cols-[150px_1fr_auto]">
            <span className="truncate text-text">{s.name}</span>
            <div className="h-8 overflow-hidden rounded-md bg-surface-muted">
              <div
                className="flex h-full items-center rounded-md px-2"
                style={{ width: `${Math.max(4, (s.value / max) * 100)}%`, background: s.color, boxShadow: s.color === "#FBBC03" ? `inset 0 0 0 1px ${YELLOW_STROKE}` : undefined }}
              />
            </div>
            <span className="num w-28 text-right">
              <span className="font-semibold text-heading">{fmtNum(s.value)}</span>
              {conv !== null && <span className="ml-2 text-small text-text-muted">{conv}%</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

