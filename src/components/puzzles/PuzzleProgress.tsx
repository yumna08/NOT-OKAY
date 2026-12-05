"use client";

import { CheckCircle2, Lock, Radar } from "lucide-react";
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
  discoveredCluesCount,
  totalCluesCount,
  onSelectStage,
}: PuzzleProgressProps) {
  const solvedCount = stages.filter((s) => s.alreadySolved).length;
  const pct =
    stages.length === 0 ? 0 : Math.round((solvedCount / stages.length) * 100);

  return (
    <section
      aria-label="Puzzle stage progression"
      className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            Escape Room Circuit
          </p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {solvedCount} of {stages.length} Challenges Cleared ({pct}%)
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-300">
          <Radar className="h-3.5 w-3.5 text-violet-400" />
          <span>
            EchoSpace Evidence:{" "}
            <strong className="text-white">
              {discoveredCluesCount}/{totalCluesCount}
            </strong>
          </span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Puzzle completion progress"
        className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-sky-500 to-emerald-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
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
                className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                  isCurrent
                    ? "border-violet-500/70 bg-violet-500/15 shadow-sm shadow-violet-950/40"
                    : isSolved
                      ? "border-emerald-500/35 bg-emerald-500/10 hover:border-emerald-400/60"
                      : isBlocked
                        ? "border-slate-800/80 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                        : "border-slate-800 bg-slate-950/80 hover:border-sky-500/40"
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {isSolved ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : isBlocked ? (
                    <Lock className="h-4 w-4 text-slate-500" />
                  ) : (
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        isCurrent
                          ? "bg-violet-500 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Stage {idx + 1} · {kindLabel}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-white">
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
