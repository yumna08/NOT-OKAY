"use client";

import { useState } from "react";
import { ArrowRight, Link2, RotateCcw } from "lucide-react";
import type { PublicPuzzle } from "@/types/puzzle";

interface MatchTheActionPuzzleProps {
  puzzle: PublicPuzzle;
  pairMap: Readonly<Record<string, string>>;
  disabled?: boolean;
  onAssignPair: (situationId: string, actionId: string) => void;
}

export function MatchTheActionPuzzle({
  puzzle,
  pairMap,
  disabled = false,
  onAssignPair,
}: MatchTheActionPuzzleProps) {
  const situations = puzzle.matchItems ?? [];
  const actions = puzzle.options;
  const matchedCount = situations.filter((s) => Boolean(pairMap[s.id])).length;

  const firstUnmatchedId =
    situations.find((s) => !pairMap[s.id])?.id ?? situations[0]?.id ?? null;
  const [selectedSituationId, setSelectedSituationId] = useState<string | null>(
    null
  );
  const activeSituationId =
    selectedSituationId && situations.some((s) => s.id === selectedSituationId)
      ? selectedSituationId
      : firstUnmatchedId;

  const actionById = new Map(actions.map((a) => [a.id, a]));
  const situationIndexById = new Map(
    situations.map((s, idx) => [s.id, idx + 1])
  );

  // Reverse lookup: which situations currently point to each action
  const linkedSituationForAction = (actionId: string): string | null => {
    for (const sit of situations) {
      if (pairMap[sit.id] === actionId) return sit.id;
    }
    return null;
  };

  const handlePickAction = (actionId: string) => {
    if (disabled || !activeSituationId) return;

    // If this action is already paired with another situation, unlink the old one cleanly
    for (const sit of situations) {
      if (sit.id !== activeSituationId && pairMap[sit.id] === actionId) {
        onAssignPair(sit.id, "");
      }
    }

    onAssignPair(activeSituationId, actionId);

    // Auto-advance selection to the next unmatched threat
    const nextTodo = situations.find(
      (s) => s.id !== activeSituationId && !pairMap[s.id]
    );
    if (nextTodo) {
      setSelectedSituationId(nextTodo.id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#9E6899]/50 bg-[#160F1D]/90 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#F3CCDE]">
          <Link2 className="h-3.5 w-3.5 text-[#D6A8C4]" />
          Tap a threat on the left, then tap its matching defense on the right
        </span>
        <span className="rounded-full border border-[#D6A8C4]/45 bg-[#5B3765]/70 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FBF7FA]">
          {matchedCount}/{situations.length} Linked
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left Column: Threats */}
        <div className="space-y-2.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
            1. Select Threat
          </p>
          {situations.map((item, idx) => {
            const isSelected = activeSituationId === item.id;
            const linkedActionId = pairMap[item.id];
            const linkedAction = linkedActionId
              ? actionById.get(linkedActionId)
              : null;

            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-all ${
                  isSelected
                    ? "border-[#F3CCDE] bg-[#5B3765]/70 shadow-[0_0_20px_rgba(214,168,196,0.22)]"
                    : linkedAction
                      ? "border-emerald-400/45 bg-emerald-500/10"
                      : "border-[#63476A]/75 bg-[#160F1D]/90 hover:border-[#BA88AE]"
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedSituationId(item.id)}
                  className="w-full p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F3CCDE]">
                      <span className="flex h-5 w-5 items-center justify-center rounded bg-[#2D1D35] text-[10px] text-[#FBF7FA]">
                        {idx + 1}
                      </span>
                      Threat #{idx + 1}
                    </span>

                    {isSelected && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#F3CCDE]">
                        Pick Defense <ArrowRight className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#FBF7FA]">
                    {item.situation}
                  </p>
                </button>

                {linkedAction && (
                  <div className="flex items-center justify-between gap-2 border-t border-[#63476A]/45 bg-[#160F1D]/60 px-3.5 py-2 text-xs">
                    <span className="truncate font-mono text-[11px] text-emerald-200">
                      Linked → {linkedAction.label}
                    </span>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => onAssignPair(item.id, "")}
                        aria-label={`Clear match for threat ${idx + 1}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#B7A6B8] hover:bg-[#2D1D35] hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Column: Defense Cards */}
        <div className="space-y-2.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
            2. Tap Matching Defense
          </p>
          {actions.map((action) => {
            const linkedSitId = linkedSituationForAction(action.id);
            const linkedNum = linkedSitId
              ? situationIndexById.get(linkedSitId)
              : null;

            return (
              <button
                key={action.id}
                type="button"
                disabled={disabled}
                onClick={() => handlePickAction(action.id)}
                className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] disabled:cursor-not-allowed disabled:opacity-65 ${
                  linkedNum
                    ? "border-emerald-400/50 bg-emerald-500/12 text-[#FBF7FA]"
                    : "border-[#63476A]/75 bg-[#160F1D]/90 text-[#D6A8C4] hover:border-[#F3CCDE] hover:bg-[#2D1D35] hover:text-[#FBF7FA]"
                }`}
              >
                <span className="text-sm leading-relaxed">{action.label}</span>
                {linkedNum && (
                  <span className="shrink-0 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    #{linkedNum}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
