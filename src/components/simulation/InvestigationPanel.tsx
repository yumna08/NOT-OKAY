"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  Radar,
  RotateCcw,
  ShieldCheck,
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
  puzzleIds = [],
  isAuthenticated = null,
  accessStatus = null,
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
      className="space-y-5"
    >
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/25 to-blue-500/20 text-violet-300 ring-1 ring-violet-500/35">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Investigation Locker · {mission.title}
              </p>
              <h2
                id="investigation-dashboard-heading"
                className="text-lg font-semibold text-white"
              >
                Investigation Progress
              </h2>
            </div>
          </div>

          {progress.discoveredCount > 0 && (
            <button
              type="button"
              onClick={onResetProgress}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Mission Evidence
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <p className="text-xs text-slate-400">Discovered Clues</p>
            <p className="mt-1 text-xl font-bold text-white">
              {progress.discoveredCount} / {progress.totalClues}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <p className="text-xs text-slate-400">Remaining</p>
            <p className="mt-1 text-xl font-bold text-slate-200">
              {progress.remainingCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <p className="text-xs text-slate-400">Completion</p>
            <p className="mt-1 text-xl font-bold text-violet-300">
              {progress.completionPercentage}% complete
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div
            role="progressbar"
            aria-valuenow={progress.completionPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Investigation completion percentage"
            className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isComplete
                  ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                  : "bg-gradient-to-r from-violet-500 to-blue-500"
              }`}
              style={{ width: `${progress.completionPercentage}%` }}
            />
          </div>
          {!isComplete && progress.discoveredCount > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                You already have partial evidence ({progress.discoveredCount}/
                {progress.totalClues}) to begin early challenges.
              </span>
              <Link
                href={`/play/${mission.id}/puzzles`}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 font-medium text-violet-200 transition-colors hover:bg-violet-500/25"
              >
                <span>Open CTRL+HER Puzzles</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {isComplete && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                  <span>Investigation Complete</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-emerald-100/90">
                  You have collected all {progress.totalClues} available clues
                  for <strong>{mission.title}</strong>. Your evidence locker is
                  ready for the next puzzle stage in CTRL+HER.
                </p>
                {puzzleIds.length > 0 && (
                  <p className="mt-1.5 text-xs text-emerald-200/80">
                    Linked puzzle modules:{" "}
                    <span className="font-mono text-emerald-100">
                      {puzzleIds.join(", ")}
                    </span>
                    {accessStatus ? ` · Status: ${accessStatus}` : ""}
                  </p>
                )}
              </div>
            </div>

            <Link
              href={`/play/${mission.id}/puzzles`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
            >
              <span>Continue to CTRL+HER Puzzle</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {isAuthenticated === false && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-slate-950/50 px-3 py-2 text-xs text-slate-300">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span>
                Playing in Guest Mode — clues are saved in this browser. Sign
                in anytime if you want server-synced progression and puzzle
                scoring.
              </span>
            </p>
          )}
        </div>
      )}

      {progress.discoveredClues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-violet-300">
            <Compass className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-white">
            No evidence collected yet.
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
            Explore EchoSpace, investigate suspicious activity, and collect
            evidence to uncover what is happening.
          </p>
          <button
            type="button"
            onClick={onReturnToFeed}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            Return to EchoSpace Feed
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Collected Evidence ({progress.discoveredClues.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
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
        </div>
      )}
    </section>
  );
}
