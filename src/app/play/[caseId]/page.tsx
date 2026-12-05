import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  Puzzle,
  Radar,
  Shield,
} from "lucide-react";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import { MissionStageNav } from "@/components/ui/MissionStageNav";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  DifficultyBadge,
  GuestModeBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import { MISSION_TRACK_META } from "@/lib/achievements-ui";
import { getAuthContext } from "@/lib/auth/session";
import { getMissionDetailForPlayer } from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Mission Briefing",
  description:
    "Review your Not Okay investigation objectives before launching the simulation.",
};

function MissionLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Loading mission briefing...
        </p>
      </div>
    </main>
  );
}

async function MissionBriefingContent({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;

  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch {
    loadError = "Unable to load mission session right now.";
  }

  if (loadError || !ctx) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h1 className="text-lg font-bold text-[#38263D]">
                Mission Unavailable
              </h1>
              <p className="mt-1 text-xs text-rose-800">{loadError}</p>
            </div>
          </div>
          <div className="mt-5">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Case Library
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const userId = ctx.isAuthenticated ? ctx.player.id : null;
  const isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
  const isRegistered = Boolean(ctx.isAuthenticated && !isGuest);

  const detail = await getMissionDetailForPlayer(caseId, userId, {
    isGuest,
  });

  if (!detail.ok) {
    const isLocked = detail.code === "MISSION_LOCKED";
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3CCDE]/70 text-[#5B3765]">
              {isLocked ? (
                <Lock className="h-5 w-5" />
              ) : (
                <AlertCircle className="h-5 w-5" />
              )}
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#5B3765]">
                {isLocked ? "Mission Locked" : "Mission Not Found"}
              </h1>
              <p className="mt-1 text-sm text-[#817382]">{detail.message}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isLocked && isRegistered && (
              <UnlockMissionButton missionId={caseId} />
            )}
            {isLocked && !isRegistered && (
              <Link
                href={`/login?next=/play/${encodeURIComponent(caseId)}`}
                className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E6899]"
              >
                Sign In to Continue
              </Link>
            )}
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Case Library
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const mission = detail.data;
  const trackMeta = MISSION_TRACK_META[mission.id];
  let discoveredCount: number | null = null;
  let solvedPuzzleCount: number | null = null;

  if (isRegistered && userId) {
    try {
      const overview = await getPlayerProgressOverview(
        userId,
        mission.id
      );
      const ovMission = overview.missions[0];
      discoveredCount = ovMission?.investigation.discoveredCount ?? 0;
      solvedPuzzleCount = ovMission?.solvedPuzzleIds.length ?? 0;
    } catch {
      // Leave counts null if overview lookup fails
    }
  }

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Missions
          </Link>
          <MissionStageNav missionId={mission.id} activeStage="overview" />
        </div>

        {/* Deep Plum Dossier Header */}
        <section className="overflow-hidden rounded-3xl border border-[#EADCE7] bg-white shadow-xs">
          <div className="bg-gradient-to-br from-[#5B3765] to-[#744880] p-6 text-white sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#F3CCDE]">
                  <Shield className="h-3.5 w-3.5" />
                  {trackMeta?.code ?? mission.id}
                </span>
                <MissionStatusBadge status={mission.status} />
                <DifficultyBadge difficulty={mission.difficulty} />
                <span className="inline-flex items-center gap-1 text-xs text-[#F3CCDE]">
                  <Clock className="h-3.5 w-3.5" />
                  {mission.estimatedDuration}
                </span>
              </div>
              {(!ctx.isAuthenticated || isGuest) && <GuestModeBadge />}
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              {mission.title}
            </h1>
            {trackMeta && (
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#F3CCDE]/85">
                Topic: {trackMeta.focusTag}
              </p>
            )}
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#FBF7FA]/95 sm:text-base">
              {mission.story}
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {mission.contentWarning && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#D6A8C4] bg-[#F7EDF3] p-4 text-xs text-[#5B3765]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <div>
                  <strong>Content Note:</strong> {mission.contentWarning}
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Investigation Objectives
                </h2>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#38263D]">
                  {mission.investigationObjectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9E6899]" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Learning Focus
                </h2>
                <p className="mt-3 text-xs leading-relaxed text-[#38263D]">
                  {mission.educationalObjective}
                </p>

                {isRegistered && (
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EADCE7] pt-3 text-xs">
                    <div>
                      <span className="block text-[11px] text-[#817382]">
                        Clues
                      </span>
                      <span className="font-bold text-[#5B3765]">
                        {discoveredCount ?? 0} / {mission.totalClues}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#817382]">
                        Puzzles
                      </span>
                      <span className="font-bold text-[#5B3765]">
                        {solvedPuzzleCount ?? 0} / {mission.puzzleIds.length}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#817382]">
                        Score
                      </span>
                      <span className="font-bold text-[#5B3765]">
                        {mission.score} pts
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Mission Flow */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3CCDE]/70 text-[#5B3765]">
                <Radar className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-bold text-[#5B3765]">
                1. Social Simulation
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                Inspect simulated profiles, posts, and messages inside the Not
                Okay sandbox to collect {mission.totalClues} clues.
              </p>
            </div>
            <Link
              href={`/play/${mission.id}/simulation`}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899]"
            >
              Launch Simulation
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7EDF3] text-[#5B3765]">
                <Puzzle className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-bold text-[#5B3765]">
                2. Verification Puzzles
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                Corroborate your discovered evidence, use guided hints if
                needed, and complete the mission challenge.
              </p>
            </div>
            <Link
              href={`/play/${mission.id}/puzzles`}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-4 py-2.5 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]"
            >
              Open Puzzles
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7EDF3] text-[#5B3765]">
                <Award className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-bold text-[#5B3765]">
                3. Results &amp; Debrief
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                Review verified scores, unlocked badges, safety takeaways, and
                your next unlocked case.
              </p>
            </div>
            <Link
              href={`/play/${mission.id}/results`}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F7EDF3]"
            >
              View Results
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function MissionBriefingPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<MissionLoadingFallback />}>
        <MissionBriefingContent params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
