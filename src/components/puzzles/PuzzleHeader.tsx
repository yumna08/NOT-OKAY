"use client";

import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import type { PublicPuzzle } from "@/types/puzzle";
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
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/play/${missionId}/simulation`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#D6A8C4]" />
            <span>EchoSpace</span>
          </Link>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-[#FBF7FA] sm:text-base">
              {missionTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {activePuzzle && kindMeta && (
            <span
              className={`hidden rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider sm:inline-flex ${kindMeta.accentClass}`}
            >
              Lock {activeIndex + 1}/{totalPuzzles} · {kindMeta.badge}
            </span>
          )}

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-[#2D1D35] px-3 py-1.5 font-mono text-xs font-bold text-[#F3CCDE]">
            <Trophy className="h-3.5 w-3.5 text-[#F3CCDE]" />
            <span>{displayScore} XP</span>
          </div>
        </div>
      </div>
    </header>
  );
}
