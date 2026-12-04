"use client";

import Link from "next/link";
import { ArrowLeft, Radar, ShieldCheck, Trophy, UserCheck } from "lucide-react";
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
  isAuthenticated,
}: PuzzleHeaderProps) {
  const kindMeta = activePuzzle
    ? PUZZLE_KIND_LABELS[activePuzzle.puzzleKind]
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/play/${missionId}/simulation`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-violet-300" />
            <span>Back to EchoSpace</span>
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                <Radar className="h-3.5 w-3.5" />
                CTRL+HER Stage
              </span>
              {activePuzzle && kindMeta && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${kindMeta.accentClass}`}
                >
                  Puzzle {activeIndex + 1}/{totalPuzzles} · {kindMeta.badge}
                </span>
              )}
            </div>
            <h1 className="truncate text-base font-bold text-white sm:text-lg">
              {missionTitle}
            </h1>
            <p className="hidden truncate text-xs text-slate-400 md:block">
              {missionDescription}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated !== null && (
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                isAuthenticated
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                  : "border-sky-500/35 bg-sky-500/10 text-sky-200"
              }`}
            >
              <UserCheck className="h-3 w-3" />
              {isAuthenticated ? "Account Synced" : "Guest · Local Mode"}
            </span>
          )}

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
