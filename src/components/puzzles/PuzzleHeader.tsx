"use client";

import Link from "next/link";
import { ArrowLeft, Radar, ShieldCheck, Trophy } from "lucide-react";
import type { PublicPuzzle } from "@/types/puzzle";
import { ProgressionDrawerButton } from "../progression/ProgressionModal";
import { PUZZLE_KIND_LABELS } from "./types";

interface PuzzleHeaderProps {
  missionId: string;
  missionTitle: string;
  missionDescription: string;
  activePuzzle: PublicPuzzle | null;
  activeIndex: number;
  totalPuzzles: number;
  displayScore: number;
  isAuthenticated: boolean | null;
}

export function PuzzleHeader({
  missionId,
  missionTitle,
  missionDescription,
  activePuzzle,
  activeIndex,
  totalPuzzles,
  displayScore,
}: PuzzleHeaderProps) {
  const kindMeta = activePuzzle
    ? PUZZLE_KIND_LABELS[activePuzzle.puzzleKind]
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/play/${missionId}/simulation`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#D6A8C4]" />
            <span>Back to EchoSpace</span>
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                <Radar className="h-3.5 w-3.5 text-[#D6A8C4]" />
                CTRL+HER Stage
              </span>
              {activePuzzle && kindMeta && (
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${kindMeta.accentClass}`}
                >
                  Puzzle {activeIndex + 1}/{totalPuzzles} · {kindMeta.badge}
                </span>
              )}
            </div>
            <h1 className="truncate text-base font-bold text-[#FBF7FA] sm:text-lg">
              {missionTitle}
            </h1>
            <p className="hidden truncate text-xs text-slate-400 md:block">
              {missionDescription}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3 py-1.5 text-xs font-semibold text-violet-100">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            <span>{displayScore} pts</span>
          </div>

          <ProgressionDrawerButton activeMissionId={missionId} label="Milestones" />

          <Link
            href={`/play/${missionId}/simulation?section=investigation`}
            className="hidden items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-sky-500/40 hover:text-white md:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
            <span>Evidence Locker</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
