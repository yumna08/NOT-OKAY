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
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 font-medium text-emerald-800 ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
        }`}
      >
        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
        <span>{variantLabel ? `${variantLabel} Collected` : "Collected"}</span>
      </span>
    );
  }

  if (partiallyCollected) {
    return (
      <span
        title={`${remaining} clue lead still available to investigate`}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-300 bg-sky-50 font-medium text-sky-800 ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
        }`}
      >
        <Sparkles className="h-3 w-3 text-sky-600" />
        <span>
          {collectedCount}/{totalCount} clues
        </span>
      </span>
    );
  }

  return (
    <span
      title="Investigatable source — inspect to uncover digital safety clues"
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D6A8C4] bg-[#F3CCDE]/60 font-medium text-[#5B3765] transition-shadow ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      }`}
    >
      <Radar className="h-3 w-3 text-[#9E6899]" />
      <span>
        {variantLabel ?? "Inspectable"}
        {totalCount > 1 ? ` (${totalCount})` : ""}
      </span>
    </span>
  );
}
