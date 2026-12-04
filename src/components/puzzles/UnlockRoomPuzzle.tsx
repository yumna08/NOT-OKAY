"use client";

import Link from "next/link";
import { CheckCircle2, KeyRound, Lock, ShieldCheck } from "lucide-react";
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
        className={`rounded-xl border p-4 ${
          lockReady
            ? "border-emerald-500/35 bg-emerald-500/10"
            : "border-amber-500/35 bg-amber-500/10"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white">
            {lockReady ? (
              <KeyRound className="h-4 w-4 text-emerald-300" />
            ) : (
              <Lock className="h-4 w-4 text-amber-300" />
            )}
            <span>
              {lockReady
                ? "Security Prerequisites Verified — Override Ready"
                : "Room Lock Sealed — Complete Prerequisites First"}
            </span>
          </p>

          {missingClues.length > 0 && (
            <Link
              href={`/play/${missionId}/simulation?section=investigation`}
              className="text-xs font-semibold text-sky-300 hover:text-sky-200"
            >
              Return to EchoSpace ({missingClues.length} clues left)
            </Link>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
              Evidence Clues
            </span>
            <span
              className={`font-semibold ${
                missingClues.length === 0
                  ? "text-emerald-300"
                  : "text-amber-300"
              }`}
            >
              {puzzle.requiredClueIds.length - missingClues.length}/
              {puzzle.requiredClueIds.length} Verified
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-300" />
              Prior Challenges
            </span>
            <span
              className={`font-semibold ${
                pendingPrereqs.length === 0
                  ? "text-emerald-300"
                  : "text-amber-300"
              }`}
            >
              {puzzle.prerequisitePuzzleIds.length - pendingPrereqs.length}/
              {puzzle.prerequisitePuzzleIds.length} Solved
            </span>
          </div>
        </div>
      </div>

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
