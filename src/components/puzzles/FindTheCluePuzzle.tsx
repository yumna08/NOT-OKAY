"use client";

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
  const multiSelect = puzzle.questionType === "multi_select";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-200">
            <Radar className="h-3.5 w-3.5" />
            Required EchoSpace Evidence ({puzzle.requiredClueIds.length - missingClueIds.length}/
            {puzzle.requiredClueIds.length})
          </p>

          <Link
            href={`/play/${missionId}/simulation?section=investigation`}
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
          >
            <span>Inspect in EchoSpace</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

        <ul className="mt-3 space-y-2">
          {puzzle.requiredClueIds.map((clueId) => {
            const collected = discoveredMap.get(clueId);
            const lead = leadMap.get(clueId);
            return (
              <li
                key={clueId}
                className={`rounded-lg border px-3 py-2.5 text-xs ${
                  collected
                    ? "border-emerald-500/30 bg-slate-950/75 text-slate-200"
                    : "border-amber-500/30 bg-amber-500/5 text-amber-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    {collected ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    {lead?.title ?? clueId}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {collected ? "Discovered" : "Not yet collected"}
                  </span>
                </div>
                {collected && (
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-emerald-200/90">
                    {collected.evidence}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        {missingClueIds.length > 0 && (
          <p className="mt-3 text-xs text-amber-200">
            Collect the remaining {missingClueIds.length} required clue
            {missingClueIds.length === 1 ? "" : "s"} in the EchoSpace simulation
            before your answer can be validated.
          </p>
        )}
      </div>

      <p className="text-xs font-medium text-sky-300">
        {multiSelect
          ? "Using the evidence above, select all verified indicators:"
          : "Using the evidence above, select the verified finding:"}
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
