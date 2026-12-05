"use client";

import { FileText, MessageSquare, User } from "lucide-react";
import type { DiscoveredClue } from "@/types/investigation";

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
      className="flex flex-col justify-between rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-4 transition-colors hover:border-[#BA88AE]"
    >
      <div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
        >
          <Icon className="h-3 w-3" />
          {meta.label}
        </span>

        <h3 className="mt-2.5 text-sm font-semibold text-[#FBF7FA]">
          {clue.title}
        </h3>

        <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
          {clue.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#63476A]/45 pt-3 text-xs">
        <p className="min-w-0 truncate text-[#D6A8C4]">{sourceLabel}</p>

        <button
          type="button"
          onClick={() => onInspectSource(clue)}
          className="shrink-0 rounded-lg border border-[#63476A] bg-[#160F1D] px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
        >
          View →
        </button>
      </div>
    </article>
  );
}
