"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ExternalLink, Radar } from "lucide-react";
import type { DiscoveredClue, PublicClueLead } from "@/types/investigation";
import type { PublicPuzzle } from "@/types/puzzle";
import { ChoiceOptionList } from "./MultipleChoicePuzzle";

interface FindTheCluePuzzleProps {
  missionId: string;
  puzzle: PublicPuzzle;
  clueLeads: readonly PublicClueLead[];
  discoveredClues: readonly DiscoveredClue[];
  selectedIds: readonly string[];
  disabled?: boolean;
  onToggleOption: (optionId: string) => void;
}

export function FindTheCluePuzzle({
  missionId,
  puzzle,
  clueLeads,
  discoveredClues,
  selectedIds,
  disabled = false,
  onToggleOption,
}: FindTheCluePuzzleProps) {
  const discoveredMap = new Map(discoveredClues.map((c) => [c.clueId, c]));
  const leadMap = new Map(clueLeads.map((l) => [l.id, l]));
  const missingClueIds = puzzle.requiredClueIds.filter(
    (id) => !discoveredMap.has(id)
  );
  const [inspectingClueId, setInspectingClueId] = useState<string | null>(null);
  const multiSelect = puzzle.questionType === "multi_select";
  const inspectedClue = inspectingClueId
    ? discoveredMap.get(inspectingClueId)
    : null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#63476A]/80 bg-[#160F1D]/85 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]">
            <Radar className="h-3.5 w-3.5 text-[#F3CCDE]" />
            Evidence Chips ({puzzle.requiredClueIds.length - missingClueIds.length}/
            {puzzle.requiredClueIds.length})
          </span>

          {missingClueIds.length > 0 && (
            <Link
              href={`/play/${missionId}/simulation?section=investigation`}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#F3CCDE] hover:text-white"
            >
              <span>Find in EchoSpace</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {puzzle.requiredClueIds.map((clueId) => {
            const collected = discoveredMap.get(clueId);
            const lead = leadMap.get(clueId);
            const active = inspectingClueId === clueId;

            return (
              <button
                key={clueId}
                type="button"
                onClick={() =>
                  setInspectingClueId((prev) => (prev === clueId ? null : clueId))
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  collected
                    ? active
                      ? "border-[#F3CCDE] bg-[#5B3765] text-[#FBF7FA]"
                      : "border-emerald-400/45 bg-emerald-500/10 text-emerald-200 hover:border-emerald-300"
                    : "border-amber-400/45 bg-amber-500/10 text-amber-200"
                }`}
              >
                {collected ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span>{lead?.title ?? clueId}</span>
              </button>
            );
          })}
        </div>

        {inspectedClue && (
          <p className="mt-2.5 rounded-lg border border-[#63476A]/70 bg-[#211629] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#F3CCDE]">
            {inspectedClue.evidence}
          </p>
        )}
      </div>

      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#BA88AE]">
        {multiSelect
          ? "Tap an evidence chip to inspect · Arm all verified signals"
          : "Tap an evidence chip to inspect · Pick the verified signal"}
      </p>

      <ChoiceOptionList
        options={puzzle.options}
        multiSelect={multiSelect}
        selectedIds={selectedIds}
        disabled={disabled}
        onToggle={onToggleOption}
      />
    </div>
  );
}
