import type { ReactNode } from "react";

export type StatusTone = "live" | "draft" | "review" | "problem";

const TONE_CLASSES: Record<StatusTone, string> = {
  live: "bg-emerald-100 text-emerald-800",
  draft: "bg-gray-100 text-gray-700",
  review: "bg-amber-100 text-amber-800",
  problem: "bg-rose-100 text-rose-800",
};

type StatusBadgeProps = {
  tone: StatusTone;
  children: ReactNode;
};

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}>
      {children}
    </span>
  );
}
