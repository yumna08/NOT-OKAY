"use client";

import { ArrowLeftRight, CheckCircle2 } from "lucide-react";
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
        <span className="flex items-center gap-1.5 font-medium">
          <ArrowLeftRight className="h-3.5 w-3.5 text-amber-300" />
          Pair every situation below with its safest digital action.
        </span>
        <span className="font-semibold text-white">
          {matchedCount}/{situations.length} Assigned
        </span>
      </div>

      <div className="space-y-3">
        {situations.map((item, idx) => {
          const chosenActionId = pairMap[item.id] ?? "";
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-4 transition-colors ${
                chosenActionId
                  ? "border-violet-500/45 bg-violet-500/10"
                  : "border-slate-800 bg-slate-950/75"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Situation {idx + 1}
                </p>
                {chosenActionId && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-300" />
                )}
              </div>

              <p className="mt-1 text-sm font-medium leading-relaxed text-white">
                {item.situation}
              </p>

              <label
                htmlFor={`match-select-${item.id}`}
                className="mt-3 block text-[11px] font-medium text-sky-300"
              >
                Protective Action
              </label>
              <select
                id={`match-select-${item.id}`}
                value={chosenActionId}
                disabled={disabled}
                onChange={(e) => onAssignPair(item.id, e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:cursor-not-allowed disabled:opacity-65"
              >
                <option value="">— Select matching response —</option>
                {actions.map((action) => (
                  <option key={action.id} value={action.id}>
                    {action.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
