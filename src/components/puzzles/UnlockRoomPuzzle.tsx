"use client";

import Link from "next/link";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import type { DiscoveredClue } from "@/types/investigation";
import type { PublicPuzzle } from "@/types/puzzle";
import { ChoiceOptionList } from "./MultipleChoicePuzzle";
import type { PuzzleStageRecord } from "./types";

interface UnlockRoomPuzzleProps {
  missionId: string;
  puzzle: PublicPuzzle;
  stages: readonly PuzzleStageRecord[];
  discoveredClues: readonly DiscoveredClue[];
  selectedIds: readonly string[];
  disabled?: boolean;
  onToggleOption: (optionId: string) => void;
}

export function UnlockRoomPuzzle({
  missionId,
  puzzle,
  stages,
  discoveredClues,
  selectedIds,
  disabled = false,
  onToggleOption,
}: UnlockRoomPuzzleProps) {
  const discoveredSet = new Set(discoveredClues.map((c) => c.clueId));
  const solvedSet = new Set(
    stages.filter((s) => s.alreadySolved).map((s) => s.puzzle.id)
  );

  const missingClues = puzzle.requiredClueIds.filter(
    (id) => !discoveredSet.has(id)
  );
  const pendingPrereqs = puzzle.prerequisitePuzzleIds.filter(
    (id) => !solvedSet.has(id)
  );
  const lockReady = missingClues.length === 0 && pendingPrereqs.length === 0;

  return (
    <div className="space-y-4">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
          lockReady
            ? "border-emerald-400/45 bg-emerald-500/10"
            : "border-amber-400/45 bg-amber-500/10"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              lockReady
                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                : "border-amber-400/50 bg-amber-500/20 text-amber-300"
            }`}
          >
            {lockReady ? (
              <KeyRound className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
          </span>
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FBF7FA]">
              {lockReady ? "Vault Override Armed" : "Vault Sealed"}
            </p>
            <p className="text-[11px] text-[#D6A8C4]">
              Clues {puzzle.requiredClueIds.length - missingClues.length}/
              {puzzle.requiredClueIds.length} · Locks{" "}
              {puzzle.prerequisitePuzzleIds.length - pendingPrereqs.length}/
              {puzzle.prerequisitePuzzleIds.length}
            </p>
          </div>
        </div>

        {missingClues.length > 0 ? (
          <Link
            href={`/play/${missionId}/simulation?section=investigation`}
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE] hover:text-white"
          >
            Collect {missingClues.length} Clues →
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Ready
          </span>
        )}
      </div>

      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#BA88AE]">
        Select the final override key to clear this mission
      </p>

      <ChoiceOptionList
        options={puzzle.options}
        multiSelect={puzzle.questionType === "multi_select"}
        selectedIds={selectedIds}
        disabled={disabled}
        onToggle={onToggleOption}
      />
    </div>
  );
}
