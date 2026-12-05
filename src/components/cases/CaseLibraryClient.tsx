"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Filter,
  Lock,
  Puzzle,
  Search,
  Sparkles,
} from "lucide-react";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import {
  DifficultyBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import type { MissionDifficulty } from "@/features/echo/types/echo.types";
import { MISSION_TRACK_META } from "@/lib/achievements-ui";
import type { MissionProgressStatus } from "@/types/database";

export interface CaseLibraryCardItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: MissionDifficulty;
  estimatedDuration: string;
  totalClues: number;
  discoveredCluesCount: number | null;
  puzzleCount: number;
  solvedPuzzleCount: number | null;
  status: MissionProgressStatus;
  accessible: boolean;
  score: number;
  unlockRequirement: string | null;
}

type StatusFilter = "all" | "available" | "completed" | "locked";

export function CaseLibraryClient({
  items,
  isRegisteredPlayer,
}: {
  items: CaseLibraryCardItem[];
  isRegisteredPlayer: boolean;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<
    "all" | MissionDifficulty
  >("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (
        statusFilter === "available" &&
        (!item.accessible || item.status === "completed")
      ) {
        return false;
      }
      if (statusFilter === "completed" && item.status !== "completed") {
        return false;
      }
      if (statusFilter === "locked" && item.accessible) {
        return false;
      }
      if (difficultyFilter !== "all" && item.difficulty !== difficultyFilter) {
        return false;
      }
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, query, statusFilter, difficultyFilter]);

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#EADCE7] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#817382]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search missions by title or topic..."
              aria-label="Search missions"
              className="w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] py-2 pl-10 pr-3.5 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#817382]">
              <Filter className="h-3.5 w-3.5" />
              Difficulty:
            </span>
            {(["all", "beginner", "intermediate", "advanced"] as const).map(
              (diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    difficultyFilter === diff
                      ? "border-[#5B3765] bg-[#5B3765] text-white"
                      : "border-[#EADCE7] bg-[#FBF7FA] text-[#38263D] hover:bg-[#F7EDF3]"
                  }`}
                >
                  {diff === "all"
                    ? "All Levels"
                    : diff.charAt(0).toUpperCase() + diff.slice(1)}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#EADCE7] pt-3">
          {(
            [
              { id: "all", label: "All Missions" },
              { id: "available", label: "Available" },
              { id: "completed", label: "Completed" },
              { id: "locked", label: "Locked" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? "bg-[#F3CCDE] text-[#5B3765]"
                  : "text-[#817382] hover:bg-[#F7EDF3] hover:text-[#38263D]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mission Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D6A8C4] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#38263D]">
            No missions matched your current filters
          </p>
          <p className="mt-1 text-xs text-[#817382]">
            Clear your search or filter selections to see all available
            missions.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mission) => {
            const trackMeta = MISSION_TRACK_META[mission.id];
            const pct =
              mission.discoveredCluesCount !== null && mission.totalClues > 0
                ? Math.round(
                    (mission.discoveredCluesCount / mission.totalClues) * 100
                  )
                : null;

            return (
              <article
                key={mission.id}
                className={`flex flex-col justify-between overflow-hidden rounded-3xl border bg-white shadow-xs transition-shadow ${
                  mission.accessible
                    ? "border-[#EADCE7] hover:shadow-md"
                    : "border-[#EADCE7] bg-white/85"
                }`}
              >
                <div>
                  {/* Card Dossier Header */}
                  <div
                    className={`border-b border-[#EADCE7] px-6 py-4 ${
                      mission.accessible ? "bg-[#F7EDF3]" : "bg-[#FBF7FA]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#5B3765]">
                        {trackMeta?.code ?? mission.id}
                      </span>
                      <MissionStatusBadge status={mission.status} />
                    </div>
                    {trackMeta && (
                      <p className="mt-1 text-[11px] font-semibold text-[#9E6899]">
                        {trackMeta.focusTag}
                      </p>
                    )}
                  </div>

                  <div className="p-6 pb-0">
                    <h2 className="text-lg font-bold text-[#5B3765]">
                      {mission.title}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <DifficultyBadge difficulty={mission.difficulty} />
                      <span className="inline-flex items-center gap-1 text-xs text-[#817382]">
                        <Clock className="h-3.5 w-3.5" />
                        {mission.estimatedDuration}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#817382]">
                      {mission.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-4 border-t border-[#EADCE7] p-6 pt-4">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-[#FBF7FA] px-3 py-2">
                      <span className="block text-[11px] text-[#817382]">
                        Evidence Clues
                      </span>
                      <span className="font-semibold text-[#38263D]">
                        {mission.discoveredCluesCount !== null
                          ? `${mission.discoveredCluesCount} / ${mission.totalClues}`
                          : `${mission.totalClues} total`}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#FBF7FA] px-3 py-2">
                      <span className="block text-[11px] text-[#817382]">
                        Puzzles
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#38263D]">
                        <Puzzle className="h-3 w-3 text-[#9E6899]" />
                        {mission.solvedPuzzleCount !== null
                          ? `${mission.solvedPuzzleCount} / ${mission.puzzleCount}`
                          : `${mission.puzzleCount} challenge`}
                      </span>
                    </div>
                  </div>

                  {pct !== null && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[#817382]">
                        <span>Investigation progress</span>
                        <span className="font-semibold text-[#5B3765]">
                          {pct}% &middot; {mission.score} pts
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F7EDF3]">
                        <div
                          className="h-full rounded-full bg-[#9E6899]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {mission.accessible ? (
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/play/${mission.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {mission.status === "completed"
                          ? "Review Mission"
                          : mission.status === "in_progress"
                            ? "Continue Mission"
                            : "Start Mission"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/play/${mission.id}/simulation`}
                        className="inline-flex items-center justify-center rounded-xl border border-[#EADCE7] bg-[#F7EDF3] px-3.5 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
                      >
                        Simulation
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-3">
                      <p className="flex items-start gap-2 text-xs text-[#817382]">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9E6899]" />
                        <span>
                          {mission.unlockRequirement ??
                            "Complete the prerequisite mission to unlock."}
                        </span>
                      </p>
                      {isRegisteredPlayer ? (
                        <UnlockMissionButton missionId={mission.id} />
                      ) : (
                        <Link
                          href="/login?next=/cases"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3765] underline hover:text-[#9E6899]"
                        >
                          Sign in with a registered account to unlock
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
