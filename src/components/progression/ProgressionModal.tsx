"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Lock,
  Radar,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { getPublicMissionSummaries } from "@/features/echo/services/scenario.service";
import { buildPlayerAchievementCatalogView } from "@/lib/scoring/achievements";
import type {
  MissionScoreBreakdown,
  PlayerAchievementItem,
} from "@/types/progression";
import { AchievementCatalogGrid } from "./AchievementBadges";

interface ApiMissionItem {
  id: string;
  slug: string;
  title: string;
  totalClues: number;
  status: string;
  accessible: boolean;
  score: number;
  unlockRequirement: string | null;
  puzzleIds: string[];
}

interface ApiProgressOverview {
  totalScore: number;
  currentMissionId: string | null;
  stats: {
    discoveredCluesCount: number;
    totalCluesCount: number;
    completedMissionsCount: number;
    totalMissionsCount: number;
    solvedPuzzlesCount: number;
    totalPuzzlesCount: number;
    achievementsCount: number;
    totalAchievementsCount: number;
    overallCompletionPercentage: number;
  };
  missions: Array<{
    missionId: string;
    slug: string;
    title: string;
    status: string;
    accessible: boolean;
    unlockRequirement: string | null;
    score: number;
    scoreBreakdown: MissionScoreBreakdown;
    investigation: { discoveredCount: number; totalClues: number };
    solvedPuzzleIds: string[];
    totalPuzzlesCount: number;
  }>;
  achievementCatalog: PlayerAchievementItem[];
}

interface ProgressionSnapshot {
  authenticated: boolean;
  totalScore: number;
  overallCompletionPercentage: number;
  currentMissionId: string | null;
  completedMissionsCount: number;
  totalMissionsCount: number;
  solvedPuzzlesCount: number;
  totalPuzzlesCount: number;
  discoveredCluesCount: number;
  totalCluesCount: number;
  missions: Array<{
    id: string;
    title: string;
    status: string;
    accessible: boolean;
    unlockRequirement: string | null;
    score: number;
    scoreBreakdown: MissionScoreBreakdown;
    cluesFound: number;
    totalClues: number;
    puzzlesSolved: number;
    totalPuzzles: number;
  }>;
  achievements: PlayerAchievementItem[];
}

function readGuestPreviewSummary(
  missionsFromApi: readonly ApiMissionItem[]
): ProgressionSnapshot {
  const summaries = getPublicMissionSummaries();
  let guestClues: string[] = [];
  let guestPuzzles: string[] = [];
  let guestPuzzlePts = 0;

  if (typeof window !== "undefined") {
    try {
      const rawClues = window.localStorage.getItem("echo:investigation:v1:mission-01");
      if (rawClues) {
        const parsed = JSON.parse(rawClues) as { clues?: Array<{ clueId: string }> };
        if (Array.isArray(parsed.clues)) {
          guestClues = parsed.clues.map((c) => c.clueId);
        }
      }
      const rawPuz = window.localStorage.getItem("echo:guest-puzzles:v1:mission-01");
      if (rawPuz) {
        const parsed = JSON.parse(rawPuz) as {
          solvedIds?: string[];
          pointsById?: Record<string, number>;
        };
        if (Array.isArray(parsed.solvedIds)) {
          guestPuzzles = parsed.solvedIds;
          guestPuzzlePts = Object.entries(parsed.pointsById ?? {})
            .filter(([id]) => parsed.solvedIds!.includes(id))
            .reduce((sum, [, pts]) => sum + (Number.isFinite(pts) ? pts : 0), 0);
        }
      }
    } catch {
      // Ignore storage access failures safely
    }
  }

  const cluePts = guestClues.length * 25;
  const guestScore = cluePts + guestPuzzlePts;
  const mList = (missionsFromApi.length > 0 ? missionsFromApi : []).map((m) => {
    const isM1 = m.id === "mission-01";
    const cluesFound = isM1 ? guestClues.length : 0;
    const puzzlesSolved = isM1 ? guestPuzzles.length : 0;
    const totalPuzzles = m.puzzleIds.length || 4;
    const scoreBreakdown: MissionScoreBreakdown = isM1
      ? {
          cluePoints: cluePts,
          puzzlePoints: guestPuzzlePts,
          completionBonus: 0,
          totalMissionScore: guestScore,
        }
      : {
          cluePoints: 0,
          puzzlePoints: 0,
          completionBonus: 0,
          totalMissionScore: 0,
        };

    return {
      id: m.id,
      title: m.title,
      status: isM1 && (cluesFound > 0 || puzzlesSolved > 0) ? "in_progress" : m.status,
      accessible: m.accessible,
      unlockRequirement: m.unlockRequirement,
      score: scoreBreakdown.totalMissionScore,
      scoreBreakdown,
      cluesFound,
      totalClues: m.totalClues,
      puzzlesSolved,
      totalPuzzles,
    };
  });

  const fallbackMissions =
    mList.length > 0
      ? mList
      : summaries.map((s, idx) => ({
          id: s.id,
          title: s.title,
          status: idx === 0 ? "unlocked" : "locked",
          accessible: idx === 0,
          unlockRequirement:
            idx === 0 ? null : "Sign in and complete the previous mission to unlock.",
          score: idx === 0 ? guestScore : 0,
          scoreBreakdown: {
            cluePoints: idx === 0 ? cluePts : 0,
            puzzlePoints: idx === 0 ? guestPuzzlePts : 0,
            completionBonus: 0,
            totalMissionScore: idx === 0 ? guestScore : 0,
          },
          cluesFound: idx === 0 ? guestClues.length : 0,
          totalClues: 4,
          puzzlesSolved: idx === 0 ? guestPuzzles.length : 0,
          totalPuzzles: 4,
        }));

  const guestUnlockedRows: Array<{
    code: string;
    missionId: string | null;
    unlockedAt: string;
  }> = [];
  const now = new Date().toISOString();
  if (guestClues.length >= 1) {
    guestUnlockedRows.push({ code: "first_clue_found", missionId: null, unlockedAt: now });
  }
  if (guestPuzzles.length >= 1) {
    guestUnlockedRows.push({ code: "first_puzzle_solved", missionId: null, unlockedAt: now });
  }
  if (guestClues.length >= 4) {
    guestUnlockedRows.push({
      code: "all_clues_mission-01",
      missionId: "mission-01",
      unlockedAt: now,
    });
  }

  const totalUnits = 24;
  const doneUnits = guestClues.length + guestPuzzles.length;

  return {
    authenticated: false,
    totalScore: guestScore,
    overallCompletionPercentage: Math.min(100, Math.round((doneUnits / totalUnits) * 100)),
    currentMissionId: "mission-01",
    completedMissionsCount: 0,
    totalMissionsCount: fallbackMissions.length,
    solvedPuzzlesCount: guestPuzzles.length,
    totalPuzzlesCount: fallbackMissions.reduce((s, m) => s + m.totalPuzzles, 0),
    discoveredCluesCount: guestClues.length,
    totalCluesCount: fallbackMissions.reduce((s, m) => s + m.totalClues, 0),
    missions: fallbackMissions,
    achievements: buildPlayerAchievementCatalogView(guestUnlockedRows),
  };
}

async function fetchProgressionSnapshot(): Promise<ProgressionSnapshot> {
  const missionsRes = await fetch("/api/missions", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const missionsJson = missionsRes.ok
    ? ((await missionsRes.json()) as {
        data?: { authenticated?: boolean; missions?: ApiMissionItem[] };
      })
    : null;
  const authed = Boolean(missionsJson?.data?.authenticated);
  const apiMissions = missionsJson?.data?.missions ?? [];

  if (!authed) {
    return readGuestPreviewSummary(apiMissions);
  }

  const progressRes = await fetch("/api/progress", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!progressRes.ok) {
    return readGuestPreviewSummary(apiMissions);
  }

  const progressJson = (await progressRes.json()) as {
    data?: ApiProgressOverview;
  };
  const overview = progressJson.data;
  if (!overview) {
    return readGuestPreviewSummary(apiMissions);
  }

  return {
    authenticated: true,
    totalScore: overview.totalScore,
    overallCompletionPercentage: overview.stats.overallCompletionPercentage,
    currentMissionId: overview.currentMissionId,
    completedMissionsCount: overview.stats.completedMissionsCount,
    totalMissionsCount: overview.stats.totalMissionsCount,
    solvedPuzzlesCount: overview.stats.solvedPuzzlesCount,
    totalPuzzlesCount: overview.stats.totalPuzzlesCount,
    discoveredCluesCount: overview.stats.discoveredCluesCount,
    totalCluesCount: overview.stats.totalCluesCount,
    missions: overview.missions.map((m) => ({
      id: m.missionId,
      title: m.title,
      status: m.status,
      accessible: m.accessible,
      unlockRequirement: m.unlockRequirement,
      score: m.score,
      scoreBreakdown: m.scoreBreakdown,
      cluesFound: m.investigation.discoveredCount,
      totalClues: m.investigation.totalClues,
      puzzlesSolved: m.solvedPuzzleIds.length,
      totalPuzzles: m.totalPuzzlesCount,
    })),
    achievements: overview.achievementCatalog,
  };
}

export function ProgressionSummaryPanel({
  activeMissionId,
  onNavigate,
}: {
  activeMissionId?: string;
  onNavigate?: () => void;
}) {
  const [snapshot, setSnapshot] = useState<ProgressionSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchProgressionSnapshot()
      .then((data) => {
        if (cancelled) return;
        setSnapshot(data);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Unable to load player progression right now.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
        <p className="mt-3 text-xs text-slate-300">
          Loading score breakdown and milestones...
        </p>
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-center text-xs text-rose-100"
      >
        {error ?? "Progression data is unavailable."}
      </div>
    );
  }

  const nextMission = snapshot.missions.find(
    (m) => m.id === snapshot.currentMissionId
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-4">
          <p className="flex items-center gap-1.5 text-xs text-violet-200">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            {snapshot.authenticated ? "Total Score" : "Guest Preview Score"}
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {snapshot.totalScore} pts
          </p>
          <p className="mt-0.5 text-[11px] text-slate-300">
            {snapshot.authenticated
              ? "Server-verified balance"
              : "Local Mission 01 preview"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            Missions Cleared
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {snapshot.completedMissionsCount} / {snapshot.totalMissionsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Overall progress: {snapshot.overallCompletionPercentage}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
            Puzzles Solved
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {snapshot.solvedPuzzlesCount} / {snapshot.totalPuzzlesCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Up to 100 pts per puzzle
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Radar className="h-3.5 w-3.5 text-violet-300" />
            Clues Discovered
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {snapshot.discoveredCluesCount} / {snapshot.totalCluesCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            +25 pts per unique clue
          </p>
        </div>
      </div>

      {nextMission && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-500/10 p-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Compass className="h-3.5 w-3.5" />
              Next Step
            </p>
            <p className="mt-1 text-sm font-medium text-white">
              {nextMission.status === "completed"
                ? "All available missions completed! Revisit any case to review takeaways."
                : nextMission.cluesFound < nextMission.totalClues
                  ? `Investigate ${nextMission.title} in EchoSpace (${nextMission.cluesFound}/${nextMission.totalClues} clues found).`
                  : `Solve the CTRL+HER puzzles for ${nextMission.title} (${nextMission.puzzlesSolved}/${nextMission.totalPuzzles} cleared).`}
            </p>
          </div>

          <Link
            href={
              nextMission.cluesFound < nextMission.totalClues
                ? `/play/${nextMission.id}/simulation`
                : `/play/${nextMission.id}/puzzles`
            }
            onClick={onNavigate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
          >
            <span>
              {nextMission.cluesFound < nextMission.totalClues
                ? "Open EchoSpace"
                : "Open Puzzles"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <section aria-labelledby="mission-roadmap-heading" className="space-y-3">
        <h3
          id="mission-roadmap-heading"
          className="text-sm font-semibold text-white"
        >
          Mission Progression &amp; Score Breakdown
        </h3>

        <div className="grid gap-3 md:grid-cols-3">
          {snapshot.missions.map((m, idx) => {
            const isCurrent = m.id === activeMissionId;
            const totalItems = m.totalClues + m.totalPuzzles;
            const doneItems = m.cluesFound + m.puzzlesSolved;
            const pct =
              totalItems === 0 ? 0 : Math.round((doneItems / totalItems) * 100);

            return (
              <div
                key={m.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  m.status === "completed"
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : !m.accessible
                      ? "border-slate-800/80 bg-slate-950/60"
                      : isCurrent
                        ? "border-violet-500/60 bg-violet-500/10"
                        : "border-slate-800 bg-slate-950/80"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Mission 0{idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                        m.status === "completed"
                          ? "bg-emerald-500/20 text-emerald-200"
                          : !m.accessible
                            ? "bg-slate-800 text-slate-400"
                            : "bg-violet-500/20 text-violet-200"
                      }`}
                    >
                      {!m.accessible && <Lock className="h-2.5 w-2.5" />}
                      {m.status.replace("_", " ")}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm font-bold text-white">
                    {m.title}
                  </p>

                  {!m.accessible && m.unlockRequirement ? (
                    <p className="mt-2 text-xs text-amber-200/90">
                      {m.unlockRequirement}
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <dl className="mt-3 space-y-1 text-[11px] text-slate-300">
                        <div className="flex justify-between">
                          <dt className="text-slate-400">Clues</dt>
                          <dd>
                            {m.cluesFound}/{m.totalClues} (+
                            {m.scoreBreakdown.cluePoints} pts)
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-slate-400">Puzzles</dt>
                          <dd>
                            {m.puzzlesSolved}/{m.totalPuzzles} (+
                            {m.scoreBreakdown.puzzlePoints} pts)
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-slate-400">Completion Bonus</dt>
                          <dd>+{m.scoreBreakdown.completionBonus} pts</dd>
                        </div>
                        <div className="flex justify-between border-t border-slate-800 pt-1 font-semibold text-white">
                          <dt>Mission Score</dt>
                          <dd>{m.score} pts</dd>
                        </div>
                      </dl>
                    </>
                  )}
                </div>

                {m.accessible && (
                  <div className="mt-3 flex gap-2 border-t border-slate-800/80 pt-3">
                    <Link
                      href={`/play/${m.id}/simulation`}
                      onClick={onNavigate}
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-200 hover:border-violet-500/50 hover:text-white"
                    >
                      EchoSpace
                    </Link>
                    <Link
                      href={`/play/${m.id}/puzzles`}
                      onClick={onNavigate}
                      className="flex-1 rounded-lg bg-violet-600/80 px-2.5 py-1.5 text-center text-[11px] font-medium text-white hover:bg-violet-500"
                    >
                      Puzzles
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <AchievementCatalogGrid achievements={snapshot.achievements} />
    </div>
  );
}

export function ProgressionDrawerButton({
  activeMissionId,
  label = "Progress",
}: {
  activeMissionId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:border-amber-300/60 hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      >
        <Award className="h-3.5 w-3.5 text-amber-300" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="progression-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  ECHO: CTRL+HER
                </p>
                <h2
                  id="progression-dialog-title"
                  className="text-lg font-bold text-white"
                >
                  Player Progression, Score Breakdown &amp; Milestones
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close progression summary"
                className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-slate-300 hover:border-slate-600 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProgressionSummaryPanel
              activeMissionId={activeMissionId}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
