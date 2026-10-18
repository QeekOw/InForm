"use client";

// One metric over time, or the current value when there isn't a trend yet.
//
// Recharts, pinned at 3.10.1 (its peer range covers React 19). Declarative
// components, which is how the rest of this codebase is written.

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EditedMarker } from "./FieldStatus";

export type TrendPoint = {
  /** Milliseconds, so points sit on a real time axis rather than evenly spaced. */
  t: number;
  /** Short date label for the axis. */
  label: string;
  value: number;
  /** Whether this Scan included a value a person typed. */
  corrected: boolean;
};

const ACCENT = "var(--color-brand)";

function formatValue(value: number, unit: string, decimals: number): string {
  return `${value.toFixed(decimals)}${unit ? ` ${unit}` : ""}`;
}

/** The change between the first and last point, phrased as a direction.
 *
 * Deliberately not judged as good or bad: whether losing weight or gaining
 * muscle is progress depends on the person's goal, and this component doesn't
 * know it. It states the movement and leaves the meaning alone. */
function describeChange(points: TrendPoint[], unit: string, decimals: number): string | null {
  if (points.length < 2) return null;
  const delta = points[points.length - 1].value - points[0].value;
  if (Math.abs(delta) < Math.pow(10, -decimals) / 2) return "No change so far";
  const direction = delta > 0 ? "Up" : "Down";
  const days = Math.round((points[points.length - 1].t - points[0].t) / 86_400_000);
  const span =
    days >= 60 ? `the past ${Math.round(days / 30)} months` : days >= 14 ? `the past ${Math.round(days / 7)} weeks` : "your first scan";
  return `${direction} ${formatValue(Math.abs(delta), unit, decimals)} ${span === "your first scan" ? "since" : "in"} ${span}`;
}

export default function TrendChart({
  title,
  unit,
  points,
  decimals = 1,
}: {
  title: string;
  unit: string;
  points: TrendPoint[];
  decimals?: number;
}) {
  if (points.length === 0) return null;

  const latest = points[points.length - 1];
  const change = describeChange(points, unit, decimals);

  // One point is not a trend. Drawing a single dot on an axis would dress up
  // "we have measured you once" as a chart, so it shows the number instead
  // (Requirement 6.3).
  if (points.length === 1) {
    return (
      <div className="rounded-card bg-surface p-[20px] text-ink shadow-card">
        <div className="flex items-baseline justify-between">
          <p className="text-[12px] font-bold">{title}</p>
          {latest.corrected && (
            <EditedMarker />
          )}
        </div>
        <p className="mt-1 text-[26px] font-bold text-brand">
          {latest.value.toFixed(decimals)}
          {unit && <span className="ml-1 text-[12px] font-medium opacity-60">{unit}</span>}
        </p>
        <p className="mt-0.5 text-2xs text-ink-muted">
          As of {latest.label}. A second scan will start a trend line here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-card bg-surface p-[20px] text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-bold">{title}</p>
        <p className="text-[24px] font-bold leading-none text-brand">
          {latest.value.toFixed(decimals)}
          {unit && <span className="ml-0.5 text-2xs font-medium text-ink-muted">{unit}</span>}
        </p>
      </div>
      {change && <p className="mt-0.5 text-2xs text-ink-muted">{change}</p>}

      <div className="mt-2 h-[120px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 4, right: 8, bottom: 0, left: -6 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--color-line)" }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
              tickFormatter={(v: number) => String(+v.toFixed(decimals + 1))}
              tickCount={3}
              tickLine={false}
              axisLine={false}
              domain={["auto", "auto"]}
              width={48}
            />
            <Tooltip
              // Recharts types the formatter's value as possibly absent, so this
              // narrows rather than assuming a number.
              formatter={(value) => {
                const numeric = typeof value === "number" ? value : Number(value);
                return [
                  Number.isFinite(numeric) ? formatValue(numeric, unit, decimals) : "—",
                  title,
                ];
              }}
              contentStyle={{
                fontSize: 11,
                borderRadius: 8,
                border: "1px solid var(--color-line)",
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={ACCENT}
              strokeWidth={2}
              dot={{ r: 3, fill: ACCENT }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
