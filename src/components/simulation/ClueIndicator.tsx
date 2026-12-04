"use client";

import { CheckCircle2, Radar, Sparkles } from "lucide-react";

interface ClueIndicatorProps {
  investigatable: boolean;
  collectedCount?: number;
  totalCount?: number;
  compact?: boolean;
  variantLabel?: string;
}

export function ClueIndicator({
  investigatable,
  collectedCount = 0,
  totalCount = 0,
  compact = false,
  variantLabel,
}: ClueIndicatorProps) {
  if (!investigatable) {
    return null;
  }

  const allCollected = totalCount > 0 && collectedCount >= totalCount;
  const partiallyCollected =
    totalCount > 1 && collectedCount > 0 && collectedCount < totalCount;
  const remaining = Math.max(0, totalCount - collectedCount);

  if (allCollected) {
    return (
      <span
        title="All clues from this source have been collected"
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/15 font-medium text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)] ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
        }`}
      >
        <CheckCircle2 className="h-3 w-3 text-emerald-300" />
        <span>{variantLabel ? `${variantLabel} Collected` : "Collected"}</span>
      </span>
    );
  }

  if (partiallyCollected) {
    return (
      <span
        title={`${remaining} clue lead still available to investigate`}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 font-medium text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.25)] ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
        }`}
      >
        <Sparkles className="h-3 w-3 text-sky-300" />
        <span>
          {collectedCount}/{totalCount} clues
        </span>
      </span>
    );
  }

  return (
    <span
      title="Investigatable source — inspect to uncover digital safety clues"
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-400/55 bg-violet-500/20 font-medium text-violet-100 shadow-[0_0_14px_rgba(139,92,246,0.3)] transition-shadow ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      }`}
    >
      <Radar className="h-3 w-3 text-violet-300" />
      <span>
        {variantLabel ?? "Inspectable"}
        {totalCount > 1 ? ` (${totalCount})` : ""}
      </span>
    </span>
  );
}
