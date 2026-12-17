"use client";

import { useState } from "react";
import { cn } from "@/components/ui/core";

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** A CSS colour, normally one of the --chart-* variables. */
  color: string;
}

export const chartColors = {
  completed: "var(--chart-completed)",
  inProgress: "var(--chart-progress)",
  pending: "var(--chart-pending)",
  overdue: "var(--chart-overdue)",
};

/** Swatch + label + value. Doubles as the table view of the chart beside it. */
export function Legend({ segments, className }: { segments: Segment[]; className?: string }) {
  return (
    <ul className={cn("space-y-1.5 text-sm", className)}>
      {segments.map((segment) => (
        <li key={segment.key} className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: segment.color }} />
          <span className="flex-1 text-muted">{segment.label}</span>
          <span className="font-semibold tabular-nums">{segment.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Parts of a whole. The centre shows the total, or the part under the pointer. */
export function Donut({ segments, totalLabel }: { segments: Segment[]; totalLabel: string }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  // Arc length left empty between neighbours so the surface shows through.
  const gap = segments.filter((segment) => segment.value > 0).length > 1 ? 2.5 : 0;

  const arcs = segments.reduce<{ segment: Segment; length: number; offset: number }[]>((list, segment) => {
    const previous = list[list.length - 1];
    const offset = previous ? previous.offset + previous.length : 0;
    list.push({ segment, length: total > 0 ? (segment.value / total) * circumference : 0, offset });
    return list;
  }, []);
  const focus = segments.find((segment) => segment.key === hovered);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`${totalLabel}: ${total}`}>
          <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--neutral-soft)" strokeWidth="10" />
          {arcs.map(({ segment, length, offset }) =>
            segment.value > 0 ? (
              <circle
                key={segment.key}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={hovered === segment.key ? 12 : 10}
                strokeDasharray={`${Math.max(length - gap, 0.5)} ${circumference}`}
                strokeDashoffset={-(offset + gap / 2)}
                className="transition-[stroke-width] duration-150"
                // A wider invisible band would complicate the markup; the 10-unit stroke is already an easy target.
                onMouseEnter={() => setHovered(segment.key)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>{`${segment.label}: ${segment.value}`}</title>
              </circle>
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums leading-none">{focus ? focus.value : total}</span>
          <span className="mt-1 max-w-24 text-[11px] leading-tight text-muted">
            {focus ? `${focus.label} · ${total > 0 ? Math.round((focus.value / total) * 100) : 0}%` : totalLabel}
          </span>
        </div>
      </div>
      <Legend segments={segments} className="min-w-40 flex-1" />
    </div>
  );
}

/** One thin bar split by status, with a tooltip per part. An empty bar shows only its track. */
export function StackedBar({ segments, className }: { segments: Segment[]; className?: string }) {
  const visible = segments.filter((segment) => segment.value > 0);
  const summary = segments.map((segment) => `${segment.label}: ${segment.value}`).join(", ");
  return (
    <div role="img" aria-label={summary} className={cn("flex h-2.5 w-full gap-0.5 rounded-sm", visible.length === 0 && "bg-neutral-soft", className)}>
      {visible.map((segment) => (
        <div key={segment.key} className="group relative min-w-1.5 rounded-sm" style={{ flexGrow: segment.value, flexBasis: 0, background: segment.color }}>
          {/* Hit area taller than the mark. */}
          <span className="absolute -inset-y-2 inset-x-0" />
          <span className="pointer-events-none absolute bottom-full start-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-surface px-2 py-1 text-xs text-fg shadow-card group-hover:block rtl:translate-x-1/2">
            {segment.label}: <span className="font-semibold tabular-nums">{segment.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** The key for a set of stacked bars: one row, above the bars. */
export function InlineLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
