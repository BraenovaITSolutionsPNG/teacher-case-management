"use client";

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The count row that opens the dashboard.
 *
 * `tone` carries meaning rather than decoration: a red count is a count the
 * Director is expected to act on, so a screen of red would be noise. Only
 * figures that are actually wrong get one.
 */
export function StatCards({
  stats,
}: {
  stats: {
    label: string;
    value: number | string;
    icon: LucideIcon;
    tone?: "default" | "alert" | "warning" | "good";
    hint?: string;
    onClick?: () => void;
  }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map(stat => (
        <StatCard key={stat.label} {...stat} />
      ))}
    </div>
  );
}

const TONES: Record<string, string> = {
  default: "border-slate-200 bg-white",
  alert: "border-rose-200 bg-rose-50/70",
  warning: "border-amber-200 bg-amber-50/70",
  good: "border-emerald-200 bg-emerald-50/70",
};

const ICON_TONES: Record<string, string> = {
  default: "bg-slate-100 text-slate-600 ring-slate-200",
  alert: "bg-rose-100 text-rose-700 ring-rose-200",
  warning: "bg-amber-100 text-amber-700 ring-amber-200",
  good: "bg-emerald-100 text-emerald-700 ring-emerald-200",
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  hint,
  onClick,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: "default" | "alert" | "warning" | "good";
  hint?: string;
  onClick?: () => void;
}) {
  const body: ReactNode = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          {label}
        </p>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1",
            ICON_TONES[tone]
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-xs text-slate-600">{hint}</p> : null}
    </>
  );

  const className = cn(
    "block rounded-xl border p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
    TONES[tone],
    onClick && "cursor-pointer transition-shadow hover:shadow-md"
  );

  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
