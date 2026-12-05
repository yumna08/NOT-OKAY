"use client";

import { Check, Lock, Sparkles } from "lucide-react";
import { PUZZLE_KIND_LABELS, type PuzzleStageRecord } from "./types";

interface PuzzleProgressProps {
  stages: readonly PuzzleStageRecord[];
  activeIndex: number;
  discoveredCluesCount: number;
  totalCluesCount: number;
  onSelectStage: (index: number) => void;
}

export function PuzzleProgress({
  stages,
  activeIndex,
  onSelectStage,
}: PuzzleProgressProps) {
  const solvedCount = stages.filter((s) => s.alreadySolved).length;
  const pct =
    stages.length === 0 ? 0 : Math.round((solvedCount / stages.length) * 100);

  return (
    <section
      aria-label="Security vault lock progression"
      className="rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-4 shadow-[0_12px_36px_rgba(10,5,16,0.5)]"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6A8C4]">
          <Sparkles className="h-3.5 w-3.5 text-[#F3CCDE]" />
          Security Locks · {solvedCount}/{stages.length} Cleared
        </span>
        <span className="font-mono text-xs font-bold text-[#F3CCDE]">
          {pct}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Puzzle completion progress"
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#160F1D]"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#9E6899] via-[#D6A8C4] to-emerald-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ol className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map((stage, idx) => {
          const isCurrent = idx === activeIndex;
          const isSolved = stage.alreadySolved;
          const isBlocked =
            stage.missingPrerequisitePuzzleIds.length > 0 && !isSolved;
          const kindLabel = PUZZLE_KIND_LABELS[stage.puzzle.puzzleKind].badge;

          return (
            <li key={stage.puzzle.id}>
              <button
                type="button"
                onClick={() => onSelectStage(idx)}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] ${
                  isCurrent
                    ? "border-[#F3CCDE]/80 bg-[#5B3765]/75 shadow-[0_0_20px_rgba(214,168,196,0.22)]"
                    : isSolved
                      ? "border-emerald-400/45 bg-emerald-500/10 hover:border-emerald-400/70"
                      : isBlocked
                        ? "border-[#63476A]/45 bg-[#160F1D]/70 text-[#B7A6B8]/70 hover:border-[#63476A]"
                        : "border-[#63476A]/75 bg-[#160F1D]/90 hover:border-[#BA88AE]"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                    isSolved
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                      : isBlocked
                        ? "border-[#63476A]/60 bg-[#211629] text-[#B7A6B8]"
                        : isCurrent
                          ? "border-[#F3CCDE]/70 bg-[#9E6899] text-[#FBF7FA]"
                          : "border-[#63476A] bg-[#211629] text-[#D6A8C4]"
                  }`}
                >
                  {isSolved ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isBlocked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    `0${idx + 1}`
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[10px] uppercase tracking-wider text-[#D6A8C4]">
                    {kindLabel}
                  </p>
                  <p className="truncate text-xs font-semibold text-[#FBF7FA]">
                    {stage.puzzle.title}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
