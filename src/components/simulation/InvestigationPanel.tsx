"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  RotateCcw,
} from "lucide-react";
import type { PublicEchoMission } from "@/features/echo/types/echo.types";
import type {
  DiscoveredClue,
  InvestigationProgress,
} from "@/types/investigation";
import { ClueCard } from "./ClueCard";

interface InvestigationPanelProps {
  mission: PublicEchoMission;
  progress: InvestigationProgress;
  sourceLabelMap: ReadonlyMap<string, string>;
  puzzleIds?: readonly string[];
  isAuthenticated?: boolean | null;
  accessStatus?: string | null;
  onReturnToFeed: () => void;
  onInspectClueSource: (clue: DiscoveredClue) => void;
  onResetProgress: () => void;
}

export function InvestigationPanel({
  mission,
  progress,
  sourceLabelMap,
  onReturnToFeed,
  onInspectClueSource,
  onResetProgress,
}: InvestigationPanelProps) {
  const isComplete =
    progress.totalClues > 0 &&
    progress.discoveredCount >= progress.totalClues;

  return (
    <section
      aria-labelledby="investigation-dashboard-heading"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/95 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="investigation-dashboard-heading"
              className="text-lg font-semibold text-[#FBF7FA]"
            >
              Clues Collected:{" "}
              <span className="font-mono text-[#F3CCDE]">
                {progress.discoveredCount}/{progress.totalClues}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-[#B7A6B8]">
              {mission.title} · {progress.completionPercentage}% complete
            </p>
          </div>

          {progress.discoveredCount > 0 && (
            <button
              type="button"
              onClick={onResetProgress}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#B7A6B8] transition-colors hover:border-rose-400/50 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        <div
          role="progressbar"
          aria-valuenow={progress.completionPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Investigation completion percentage"
          className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#160F1D]"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isComplete
                ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                : "bg-gradient-to-r from-[#9E6899] to-[#F3CCDE]"
            }`}
            style={{ width: `${progress.completionPercentage}%` }}
          />
        </div>

        {!isComplete && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B7A6B8]">
            <span>
              Find {progress.remainingCount} more clue
              {progress.remainingCount === 1 ? "" : "s"} in EchoSpace to unlock
              Verification Puzzles.
            </span>
            <button
              type="button"
              onClick={onReturnToFeed}
              className="inline-flex items-center gap-1 rounded-lg border border-[#63476A] bg-[#160F1D] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#F3CCDE] transition-colors hover:border-[#BA88AE]"
            >
              <span>Back to Feed</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {isComplete && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                All clues collected
              </h3>
              <p className="text-xs text-emerald-100/85">
                Verification Puzzles are now unlocked.
              </p>
            </div>
          </div>

          <Link
            href={`/play/${mission.id}/puzzles`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <span>Continue to Puzzles</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {progress.discoveredClues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#63476A] bg-[#211629]/70 p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#D6A8C4]/40 bg-[#2D1D35] text-[#F3CCDE]">
            <Compass className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-[#FBF7FA]">
            No clues collected yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#B7A6B8]">
            Explore profiles, posts, and messages in the feed to gather clues.
          </p>
          <button
            type="button"
            onClick={onReturnToFeed}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] transition-opacity hover:opacity-95"
          >
            Explore Feed
          </button>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {progress.discoveredClues.map((clue) => (
            <ClueCard
              key={clue.clueId}
              clue={clue}
              sourceLabel={
                sourceLabelMap.get(`${clue.sourceType}:${clue.sourceId}`) ??
                clue.sourceId
              }
              onInspectSource={onInspectClueSource}
            />
          ))}
        </div>
      )}
    </section>
  );
}
