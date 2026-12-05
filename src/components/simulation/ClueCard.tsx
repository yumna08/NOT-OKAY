"use client";

import {
  CheckCircle2,
  FileText,
  MessageSquare,
  User,
} from "lucide-react";
import type { DiscoveredClue } from "@/types/investigation";
import { formatEchoTimestamp } from "./format";

interface ClueCardProps {
  clue: DiscoveredClue;
  sourceLabel: string;
  onInspectSource: (clue: DiscoveredClue) => void;
}

const SOURCE_META: Record<
  DiscoveredClue["sourceType"],
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  profile: {
    label: "Profile",
    icon: User,
    badgeClass: "border-violet-500/35 bg-violet-500/15 text-violet-200",
  },
  post: {
    label: "Post",
    icon: FileText,
    badgeClass: "border-blue-500/35 bg-blue-500/15 text-blue-200",
  },
  message: {
    label: "Message",
    icon: MessageSquare,
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-200",
  },
};

export function ClueCard({
  clue,
  sourceLabel,
  onInspectSource,
}: ClueCardProps) {
  const meta = SOURCE_META[clue.sourceType];
  const Icon = meta.icon;

  return (
    <article
      data-echo-collected-clue={clue.clueId}
      className="flex flex-col justify-between rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-4 transition-colors hover:border-[#BA88AE] sm:p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
          >
            <Icon className="h-3 w-3" />
            {meta.label}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            Collected
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold text-[#FBF7FA]">
          {clue.title}
        </h3>

        <p className="mt-1.5 text-sm leading-relaxed text-[#B7A6B8]">
          {clue.description}
        </p>

        <div className="mt-3 rounded-xl border border-[#63476A]/65 bg-[#160F1D]/85 p-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#BA88AE]">
            Recorded Evidence
          </p>
          <p className="mt-1 font-mono text-xs leading-relaxed text-[#F3CCDE]">
            {clue.evidence}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#63476A]/45 pt-3 text-xs">
        <div className="min-w-0">
          <p className="truncate font-medium text-[#D6A8C4]">
            Source: {sourceLabel}
          </p>
          <time
            dateTime={clue.discoveredAt}
            className="text-[11px] text-[#817382]"
          >
            Collected {formatEchoTimestamp(clue.discoveredAt)}
          </time>
        </div>

        <button
          type="button"
          onClick={() => onInspectSource(clue)}
          className="shrink-0 rounded-lg border border-[#63476A] bg-[#160F1D] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
        >
          View Source →
        </button>
      </div>
    </article>
  );
}
