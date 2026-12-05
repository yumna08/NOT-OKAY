"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Search,
} from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type { EchoClue } from "@/types/investigation";

interface SourceInvestigationBoxProps {
  summary: SourceInvestigationSummary;
  label: string;
  compact?: boolean;
  collectingClueId?: string | null;
  onCollectClue: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
}

export function SourceInvestigationBox({
  summary,
  label,
  compact = false,
  collectingClueId = null,
  onCollectClue,
  onOpenDashboard,
}: SourceInvestigationBoxProps) {
  const [expanded, setExpanded] = useState(false);

  if (!summary.isInvestigatable) {
    return null;
  }

  return (
    <div
      data-echo-investigation-box={summary.sourceId}
      className={`rounded-xl border transition-colors ${
        summary.allCollected
          ? "border-emerald-300 bg-emerald-50"
          : "border-[#D6A8C4] bg-[#F7EDF3]"
      } ${compact ? "p-2.5 text-xs" : "p-3.5 text-sm"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {summary.allCollected ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <Search className="h-4 w-4 shrink-0 text-[#9E6899]" />
          )}
          <span className="font-semibold text-[#38263D]">
            {summary.allCollected
              ? `All ${summary.totalSourceClues} ${summary.totalSourceClues === 1 ? "clue" : "clues"} collected`
              : `${summary.remainingCount} ${summary.remainingCount === 1 ? "clue lead" : "clue leads"} available`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className={`inline-flex items-center gap-1.5 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
            compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
          } ${
            summary.allCollected
              ? "border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
              : "bg-[#5B3765] text-white hover:bg-[#9E6899]"
          }`}
        >
          <span>{expanded ? "Hide Inspection" : label}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <ul className="mt-3 space-y-2.5 border-t border-[#EADCE7] pt-3">
          {summary.leads.map((lead, idx) => (
            <li
              key={lead.clueId}
              data-echo-clue-lead={lead.clueId}
              className="rounded-xl border border-[#EADCE7] bg-white p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E6899]">
                    Lead {idx + 1} of {summary.totalSourceClues}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#38263D] sm:text-sm">
                    {lead.title}
                  </p>
                </div>

                {lead.collected ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Collected
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={collectingClueId === lead.clueId}
                    onClick={() =>
                      void onCollectClue(
                        lead.sourceType,
                        lead.sourceId,
                        lead.clueId
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#5B3765] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#9E6899] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    {collectingClueId === lead.clueId
                      ? "Collecting..."
                      : "Collect Clue"}
                  </button>
                )}
              </div>

              {lead.collected && lead.discoveredClue ? (
                <div className="mt-2.5 space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs">
                  <p className="font-semibold text-emerald-800">
                    You have already collected this clue.
                  </p>
                  <p className="text-[#38263D]">
                    {lead.discoveredClue.description}
                  </p>
                  <p className="rounded border border-[#EADCE7] bg-white px-2 py-1.5 font-mono text-[11px] text-[#38263D]">
                    {lead.discoveredClue.evidence}
                  </p>
                  {onOpenDashboard && (
                    <button
                      type="button"
                      onClick={onOpenDashboard}
                      className="pt-1 text-[11px] font-semibold text-[#5B3765] hover:text-[#9E6899]"
                    >
                      Review in Investigation Locker →
                    </button>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#817382]">
                  Collect this clue to record its evidence in your Investigation
                  Locker.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
