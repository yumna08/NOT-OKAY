"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
} from "lucide-react";
import { getClientInvestigationProgress } from "@/features/echo/services/investigation.client";
import type { MissionDifficulty } from "@/features/echo/types/echo.types";
import type { PublicClueLead } from "@/types/investigation";
import type { MissionProgressStatus } from "@/types/database";
import { MissionIllustration } from "./MissionIllustrations";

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
  clueLeads?: readonly PublicClueLead[];
}

const STATUS_DISPLAY: Record<
  MissionProgressStatus,
  { label: string; badgeClass: string }
> = {
  unlocked: {
    label: "UNLOCKED",
    badgeClass:
      "border-[#D6A8C4]/60 bg-[#5B3765]/70 text-[#F3CCDE]",
  },
  in_progress: {
    label: "IN PROGRESS",
    badgeClass:
      "border-[#F3CCDE]/70 bg-[#9E6899]/40 text-[#FBF7FA]",
  },
  completed: {
    label: "COMPLETED",
    badgeClass:
      "border-[#F3CCDE]/80 bg-[#5B3765] text-[#F3CCDE]",
  },
  locked: {
    label: "LOCKED",
    badgeClass:
      "border-[#63476A] bg-[#160F1D]/85 text-[#B7A6B8]",
  },
};

function getCaseCode(missionId: string, index: number): string {
  const num = missionId.replace("mission-", "");
  return `MISSION ${num || `0${index + 1}`}`;
}

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getMissionActionLabel(status: MissionProgressStatus): string {
  if (status === "completed") return "REVIEW CASE";
  if (status === "in_progress") return "CONTINUE MISSION";
  return "START MISSION";
}

export function CaseLibraryClient({
  items,
  isRegisteredPlayer,
}: {
  items: CaseLibraryCardItem[];
  isRegisteredPlayer: boolean;
  isGuest?: boolean;
}) {
  const defaultIndex = Math.max(
    0,
    items.findIndex((item) => item.accessible && item.status !== "completed")
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(defaultIndex);
  const trackRef = useRef<HTMLDivElement>(null);

  const guestMission01Leads = useMemo(
    () => items.find((item) => item.id === "mission-01")?.clueLeads ?? [],
    [items]
  );

  const guestSnapshot = useSyncExternalStore(
    subscribeStorage,
    () => {
      if (isRegisteredPlayer) return "null";
      try {
        const localInv = getClientInvestigationProgress(
          "mission-01",
          guestMission01Leads
        );
        const rawGuestPuz = window.localStorage.getItem(
          "echo:guest-puzzles:v1:mission-01"
        );
        let puzCount = 0;
        if (rawGuestPuz) {
          const parsed = JSON.parse(rawGuestPuz) as { solvedIds?: unknown };
          if (Array.isArray(parsed.solvedIds)) {
            puzCount = parsed.solvedIds.length;
          }
        }
        return `${localInv.discoveredCount}:${puzCount}`;
      } catch {
        return "0:0";
      }
    },
    () => "null"
  );

  const [guestM1CluesCount, guestM1PuzzlesCount] = useMemo(() => {
    if (guestSnapshot === "null") return [null, null] as const;
    const [cluesStr, puzStr] = guestSnapshot.split(":");
    return [Number(cluesStr) || 0, Number(puzStr) || 0] as const;
  }, [guestSnapshot]);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-[#63476A] bg-[#211629] p-10 text-center">
        <p className="font-mono text-sm uppercase tracking-widest text-[#F3CCDE]">
          No Missions Registered
        </p>
        <p className="mt-2 text-xs text-[#B7A6B8]">
          No digital safety missions are currently available.
        </p>
      </div>
    );
  }

  const safeIndex = Math.min(Math.max(selectedIndex, 0), items.length - 1);

  const selectMissionAt = (idx: number) => {
    setSelectedIndex(idx);
    const el = trackRef.current?.children.item(idx) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  const goPrev = () =>
    selectMissionAt((safeIndex - 1 + items.length) % items.length);
  const goNext = () => selectMissionAt((safeIndex + 1) % items.length);

  const getMissionMetrics = (mission: CaseLibraryCardItem) => {
    const isGuestM1 = !isRegisteredPlayer && mission.id === "mission-01";
    const cluesFound = isRegisteredPlayer
      ? mission.discoveredCluesCount ?? 0
      : isGuestM1
        ? guestM1CluesCount ?? 0
        : 0;
    const puzzlesSolved = isRegisteredPlayer
      ? mission.solvedPuzzleCount ?? 0
      : isGuestM1
        ? guestM1PuzzlesCount ?? 0
        : 0;

    const totalUnits = mission.totalClues + mission.puzzleCount;
    const doneUnits = Math.min(totalUnits, cluesFound + puzzlesSolved);
    const pct =
      mission.status === "completed"
        ? 100
        : totalUnits > 0
          ? Math.round((doneUnits / totalUnits) * 100)
          : 0;

    return { cluesFound, puzzlesSolved, pct };
  };

  return (
    <section
      aria-label="Mission selection stage"
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") goPrev();
        if (e.key === "ArrowRight") goNext();
      }}
    >
      <div className="relative flex items-center gap-2 sm:gap-3">
        {/* Previous Mission Control */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous mission"
              className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg border border-[#63476A] bg-[#160F1D]/90 text-[#D6A8C4] transition-colors hover:border-[#F3CCDE] hover:bg-[#2D1D35] hover:text-[#FBF7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] sm:h-11 sm:w-10"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            {/* Horizontal Scrollable Mission Track */}
            <div
              ref={trackRef}
              className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-3 lg:gap-5"
            >
              {items.map((mission, idx) => {
                const isCenter = idx === 1;
                const isSelected = idx === safeIndex;
                const statusInfo = STATUS_DISPLAY[mission.status];
                const cardMetrics = getMissionMetrics(mission);

                return (
                  <article
                    key={mission.id}
                    onClick={() => selectMissionAt(idx)}
                    className={`flex w-[88%] shrink-0 snap-center sm:w-[330px] lg:w-[calc((100%-2.5rem)/3)] ${
                      isSelected ? "lg:scale-[1.02]" : "lg:scale-[0.98]"
                    } group relative cursor-pointer flex-col justify-between overflow-hidden rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? "border-[#F3CCDE] bg-[#2D1D35] shadow-[0_0_30px_rgba(214,168,196,0.22)] ring-1 ring-[#D6A8C4]/45"
                        : mission.accessible
                          ? "border-[#63476A] bg-[#211629] hover:border-[#BA88AE]"
                          : "border-[#63476A]/75 bg-[#160F1D]/90 hover:border-[#9E6899]/70"
                    }`}
                  >
                    {/* Selected top accent bar */}
                    <div
                      aria-hidden="true"
                      className={`h-1 w-full transition-opacity ${
                        isSelected
                          ? "bg-gradient-to-r from-[#9E6899] via-[#F3CCDE] to-[#9E6899] opacity-100"
                          : "bg-[#5B3765] opacity-40"
                      }`}
                    />

                    <div className={`space-y-3.5 ${isCenter ? "p-4 sm:p-5" : "p-4"}`}>
                      {/* Card Metadata Row */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6A8C4]">
                          {getCaseCode(mission.id, idx)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusInfo.badgeClass}`}
                        >
                          {mission.status === "completed" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : !mission.accessible ? (
                            <Lock className="h-3 w-3" />
                          ) : null}
                          {statusInfo.label}
                        </span>
                      </div>

                      {/* Bespoke Mission Illustration */}
                      <div className="relative overflow-hidden rounded-lg border border-[#63476A]/80 bg-[#160F1D]">
                        <MissionIllustration
                          missionId={mission.id}
                          locked={!mission.accessible}
                          className={`h-auto w-full transition-transform duration-300 group-hover:scale-[1.02] ${
                            !mission.accessible ? "opacity-55 saturate-75" : ""
                          }`}
                        />

                        {/* Lock Overlay for Unavailable Missions */}
                        {!mission.accessible && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#160F1D]/45 backdrop-blur-[1px]">
                            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#D6A8C4]/55 bg-[#211629]/95 text-[#F3CCDE] shadow-[0_0_20px_rgba(214,168,196,0.22)]">
                              <Lock className="h-5 w-5" />
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Title & Technical Tags */}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#B7A6B8]">
                          <span className="rounded border border-[#63476A] bg-[#160F1D]/80 px-2 py-0.5 text-[#D6A8C4]">
                            {mission.difficulty}
                          </span>
                          <span>{mission.estimatedDuration}</span>
                          <span>
                            &middot; {mission.totalClues} CLUES &middot;{" "}
                            {mission.puzzleCount} PUZZLES
                          </span>
                        </div>

                        <h2
                          className={`mt-2.5 font-bold tracking-tight text-[#FBF7FA] ${
                            isCenter ? "text-lg sm:text-xl" : "text-base sm:text-lg"
                          }`}
                        >
                          {mission.title}
                        </h2>
                      </div>

                      {/* Action Footer */}
                      <div className="border-t border-[#63476A]/55 pt-3">
                        {mission.accessible ? (
                          <Link
                            href={`/play/${mission.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#F3CCDE]/60 bg-[#5B3765] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF7FA] shadow-[0_0_20px_rgba(158,104,153,0.3)] transition-all hover:border-[#F3CCDE] hover:bg-[#9E6899] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
                          >
                            <span>{getMissionActionLabel(mission.status)}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <div className="space-y-2">
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D]/80 px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#B7A6B8]/75"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              <span>LOCKED</span>
                            </button>
                            {mission.unlockRequirement && (
                              <p className="text-center font-mono text-[10px] leading-snug text-[#B7A6B8]">
                                {mission.unlockRequirement}
                              </p>
                            )}
                          </div>
                        )}

                        {mission.accessible && isRegisteredPlayer && (
                          <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#B7A6B8]">
                            <span>
                              PROGRESS {cardMetrics.pct}% ({cardMetrics.cluesFound}/
                              {mission.totalClues} CLUES)
                            </span>
                            <span className="text-[#F3CCDE]">
                              {mission.score} PTS
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

        {/* Next Mission Control */}
        <button
          type="button"
          onClick={goNext}
          aria-label="Next mission"
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg border border-[#63476A] bg-[#160F1D]/90 text-[#D6A8C4] transition-colors hover:border-[#F3CCDE] hover:bg-[#2D1D35] hover:text-[#FBF7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] sm:h-11 sm:w-10"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
