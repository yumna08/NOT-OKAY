import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  Puzzle,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { MissionStageNav } from "@/components/ui/MissionStageNav";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  GuestModeBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import { getMissionById } from "@/features/echo/services/scenario.service";
import {
  ACHIEVEMENT_CATALOG,
  MISSION_TRACK_META,
} from "@/lib/achievements-ui";
import { getAuthContext } from "@/lib/auth/session";
import {
  getMissionDetailForPlayer,
  MISSION_ORDER,
} from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Mission Results",
  description:
    "Review your Not Okay score, verified evidence summary, and safety takeaways.",
};

function ResultsLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Loading mission results...
        </p>
      </div>
    </main>
  );
}

async function ResultsContent({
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
    loadError = "Unable to load mission results right now.";
  }

  if (loadError || !ctx) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h1 className="text-lg font-bold text-[#38263D]">
                Results Unavailable
              </h1>
              <p className="mt-1 text-xs text-rose-800">{loadError}</p>
            </div>
          </div>
          <div className="mt-5">
            <Link
              href="/cases"
              className="text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
            >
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
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#9E6899]" />
            <div>
              <h1 className="text-xl font-bold text-[#5B3765]">
                {detail.code === "MISSION_LOCKED"
                  ? "Mission Locked"
                  : "Mission Not Found"}
              </h1>
              <p className="mt-1 text-sm text-[#817382]">{detail.message}</p>
            </div>
          </div>
          <div className="mt-6">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E6899]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Case Library
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const mission = detail.data;
  const trackMeta = MISSION_TRACK_META[mission.id];

  if (!isRegistered || !userId) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <MissionStageNav missionId={mission.id} activeStage="results" />

          <section className="rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs sm:p-8">
            <GuestModeBadge />
            <h1 className="mt-4 text-2xl font-bold text-[#5B3765]">
              Sign in to view verified mission results
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#817382]">
              Persistent scores, solved puzzles, and completion badges are saved
              only for registered Not Okay accounts.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
              >
                Create Account
              </Link>
              <Link
                href={`/play/${mission.id}/simulation`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-xs font-semibold text-[#38263D] hover:bg-[#F7EDF3]"
              >
                <Radar className="h-3.5 w-3.5 text-[#9E6899]" />
                Back to Simulation
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  let overview: Awaited<ReturnType<typeof getPlayerProgressOverview>> | null =
    null;
  let dataError: string | null = null;

  try {
    overview = await getPlayerProgressOverview(
      userId,
      mission.id,
      { isGuest: false }
    );
  } catch {
    dataError = "Unable to load mission results right now.";
  }

  const ovMission = overview?.missions[0];
  const discoveredClues = ovMission?.investigation.discoveredClues ?? [];
  const solvedCount = ovMission?.solvedPuzzleIds.length ?? 0;
  const missionAchievements =
    overview?.achievements.filter(
      (a) => a.missionId === mission.id || a.code === "ctrl_her_graduate"
    ) ?? [];
  const isCompleted = mission.status === "completed";

  const idx = MISSION_ORDER.indexOf(
    mission.id as (typeof MISSION_ORDER)[number]
  );
  const nextMissionId =
    idx >= 0 && idx + 1 < MISSION_ORDER.length ? MISSION_ORDER[idx + 1] : null;
  const nextMissionMeta = nextMissionId ? getMissionById(nextMissionId) : null;

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/play/${mission.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Mission Briefing
          </Link>
          <MissionStageNav missionId={mission.id} activeStage="results" />
        </div>

        {dataError ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs"
          >
            <p className="text-sm font-bold text-[#38263D]">
              Unable to load mission results
            </p>
            <p className="mt-1 text-xs text-rose-800">{dataError}</p>
          </div>
        ) : (
          <>
            <header className="overflow-hidden rounded-3xl border border-[#EADCE7] bg-white shadow-xs">
              <div className="bg-gradient-to-br from-[#5B3765] to-[#744880] p-6 text-white sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#F3CCDE]">
                      {trackMeta?.code ?? mission.id} &middot; Debrief
                    </span>
                    <MissionStatusBadge status={mission.status} />
                  </div>
                  <span className="text-xs font-semibold text-[#F3CCDE]">
                    Total Account Score: {overview?.totalScore ?? 0} pts
                  </span>
                </div>

                <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
                  {isCompleted
                    ? `${mission.title} — Completed`
                    : `${mission.title} — In Progress`}
                </h1>

                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#FBF7FA]/90">
                  {isCompleted
                    ? "All required investigation evidence and verification puzzles have been solved for this case."
                    : "Finish discovering clues inside the Not Okay simulation and solve the verification puzzles to complete this case."}
                </p>
              </div>

              <div className="grid gap-4 p-6 sm:grid-cols-3 sm:p-8">
                <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
                  <p className="text-xs text-[#817382]">Mission Score</p>
                  <p className="mt-1 text-2xl font-bold text-[#5B3765]">
                    {ovMission?.score ?? mission.score} pts
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
                  <p className="text-xs text-[#817382]">Clues Verified</p>
                  <p className="mt-1 text-2xl font-bold text-[#38263D]">
                    {discoveredClues.length} / {mission.totalClues}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
                  <p className="text-xs text-[#817382]">Puzzles Solved</p>
                  <p className="mt-1 text-2xl font-bold text-[#38263D]">
                    {solvedCount} / {mission.puzzleIds.length}
                  </p>
                </div>
              </div>
            </header>

            {/* Educational Takeaway */}
            <section className="rounded-3xl border border-[#D6A8C4] bg-[#F7EDF3] p-6 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5B3765] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#5B3765]">
                    Digital Safety Takeaway
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#38263D]">
                    {mission.educationalObjective}
                  </p>
                </div>
              </div>
            </section>

            {/* Collected Evidence Recap */}
            <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-7">
              <h2 className="text-base font-bold text-[#5B3765]">
                Verified Evidence Summary ({discoveredClues.length})
              </h2>

              {discoveredClues.length === 0 ? (
                <p className="mt-3 text-xs text-[#817382]">
                  No clues saved yet for this mission.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {discoveredClues.map((clue) => (
                    <div
                      key={clue.clueId}
                      className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[#5B3765]">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        <span>{clue.title}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                        {clue.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {missionAchievements.length > 0 && (
              <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#5B3765]">
                  <Award className="h-4.5 w-4.5 text-[#9E6899]" />
                  Earned Milestones
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {missionAchievements.map((ach) => (
                    <span
                      key={ach.code}
                      className="rounded-full border border-[#D6A8C4] bg-[#F3CCDE]/60 px-3.5 py-1 text-xs font-semibold text-[#5B3765]"
                    >
                      {ACHIEVEMENT_CATALOG[ach.code]?.title ?? ach.code}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Next Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap gap-3">
                {!isCompleted && (
                  <>
                    <Link
                      href={`/play/${mission.id}/simulation`}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-4 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
                    >
                      <Radar className="h-3.5 w-3.5" />
                      Back to Simulation
                    </Link>
                    <Link
                      href={`/play/${mission.id}/puzzles`}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
                    >
                      <Puzzle className="h-3.5 w-3.5" />
                      Finish Puzzles
                    </Link>
                  </>
                )}

                {isCompleted && nextMissionId && nextMissionMeta && (
                  <Link
                    href={`/play/${nextMissionId}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
                  >
                    Next Case: {nextMissionMeta.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  href="/cases"
                  className="rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
                >
                  Case Library
                </Link>
                <Link
                  href="/dashboard"
                  className="rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
                >
                  Dashboard
                </Link>
                <Link
                  href="/profile"
                  className="rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
                >
                  Profile
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function MissionResultsPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<ResultsLoadingFallback />}>
        <ResultsContent params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
