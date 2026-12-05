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
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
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
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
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
        <div className="relative mx-auto max-w-xl rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#FBF7FA]">
                Results Unavailable
              </h1>
              <p className="mt-1 text-xs text-rose-200">{loadError}</p>
            </div>
          </div>
          <div className="mt-5">
            <Link
              href="/cases"
              className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:text-white"
            >
              Back to Missions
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
        <div className="relative mx-auto max-w-xl rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#F3CCDE]" />
            <div>
              <h1 className="text-xl font-bold text-[#FBF7FA]">
                {detail.code === "MISSION_LOCKED"
                  ? "Mission Locked"
                  : "Mission Not Found"}
              </h1>
              <p className="mt-1 text-sm text-[#B7A6B8]">{detail.message}</p>
            </div>
          </div>
          <div className="mt-6">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Missions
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
          <MissionStageNav
            missionId={mission.id}
            activeStage="results"
            puzzlesUnlocked={false}
            resultsUnlocked={false}
          />

          <section className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
            <CornerBrackets />
            <GuestModeBadge />
            <h1 className="mt-4 text-2xl font-bold text-[#FBF7FA]">
              Sign in to view verified mission results
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#B7A6B8]">
              Persistent scores, solved puzzles, and completion badges are saved
              only for registered Not Okay accounts.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
              >
                Create Account
              </Link>
              <Link
                href={`/play/${mission.id}/simulation`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                <Radar className="h-3.5 w-3.5 text-[#D6A8C4]" />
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
  const simulationDone =
    discoveredClues.length >= mission.totalClues ||
    solvedCount > 0 ||
    isCompleted;
  const summaryUnlocked =
    isCompleted ||
    (mission.puzzleIds.length > 0 && solvedCount >= mission.puzzleIds.length);

  if (!dataError && !summaryUnlocked) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/play/${mission.id}`}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D6A8C4] hover:text-[#F3CCDE]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Mission Briefing
            </Link>
            <MissionStageNav
              missionId={mission.id}
              activeStage="results"
              puzzlesUnlocked={simulationDone}
              resultsUnlocked={false}
            />
          </div>

          <section className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
            <CornerBrackets />
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
                <Lock className="h-5 w-5" />
              </span>
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#BA88AE]">
                  Step 3 Locked // Sequence Required
                </p>
                <h1 className="text-xl font-bold text-[#FBF7FA] sm:text-2xl">
                  Mission Completed Summary Is Locked
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-[#B7A6B8]">
                  {!simulationDone
                    ? `Finish Step 1 (Simulation: ${discoveredClues.length}/${mission.totalClues} clues) and Step 2 (Verification Puzzles) to unlock your completed mission summary.`
                    : `Finish Step 2 (Verification Puzzles: ${solvedCount}/${mission.puzzleIds.length} solved) to unlock your completed mission summary.`}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {!simulationDone ? (
                <Link
                  href={`/play/${mission.id}/simulation`}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                >
                  <Radar className="h-4 w-4" />
                  Continue Simulation
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href={`/play/${mission.id}/puzzles`}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                >
                  <Puzzle className="h-4 w-4" />
                  Continue to Verification Puzzles
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <Link
                href={`/play/${mission.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Mission Briefing
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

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
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D6A8C4] hover:text-[#F3CCDE]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Mission Briefing
          </Link>
          <MissionStageNav
            missionId={mission.id}
            activeStage="results"
            puzzlesUnlocked={simulationDone}
            resultsUnlocked={summaryUnlocked}
          />
        </div>

        {dataError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6"
          >
            <p className="text-sm font-bold text-[#FBF7FA]">
              Unable to load mission results
            </p>
            <p className="mt-1 text-xs text-rose-200">{dataError}</p>
          </div>
        ) : (
          <>
            <header className="relative overflow-hidden rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 shadow-[0_0_40px_rgba(91,55,101,0.22)]">
              <CornerBrackets />
              <div className="border-b border-[#63476A]/55 bg-gradient-to-br from-[#2D1D35] to-[#1A1123] p-6 text-[#FBF7FA] sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#D6A8C4]/45 bg-[#160F1D]/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#F3CCDE]">
                      {trackMeta?.code ?? mission.id} · Debrief
                    </span>
                    <MissionStatusBadge status={mission.status} />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#F3CCDE]">
                    TOTAL SCORE: {overview?.totalScore ?? 0} PTS
                  </span>
                </div>

                <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
                  {isCompleted
                    ? `${mission.title} — Completed`
                    : `${mission.title} — In Progress`}
                </h1>

                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#B7A6B8]">
                  {isCompleted
                    ? "All required investigation evidence and verification puzzles have been solved for this case."
                    : "Finish discovering clues inside the Not Okay simulation and solve the verification puzzles to complete this case."}
                </p>
              </div>

              <div className="grid gap-4 p-6 sm:grid-cols-3 sm:p-8">
                <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/80 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                    Mission Score
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#F3CCDE]">
                    {ovMission?.score ?? mission.score} PTS
                  </p>
                </div>
                <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/80 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                    Clues Verified
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#FBF7FA]">
                    {discoveredClues.length} / {mission.totalClues}
                  </p>
                </div>
                <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/80 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                    Puzzles Solved
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#FBF7FA]">
                    {solvedCount} / {mission.puzzleIds.length}
                  </p>
                </div>
              </div>
            </header>

            {/* Educational Takeaway */}
            <section className="rounded-2xl border border-[#9E6899]/55 bg-[#211629]/90 p-6 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#F3CCDE]">
                    Digital Safety Takeaway
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#D6A8C4]">
                    {mission.educationalObjective}
                  </p>
                </div>
              </div>
            </section>

            {/* Collected Evidence Recap */}
            <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-7">
              <h2 className="text-base font-bold text-[#FBF7FA]">
                Verified Evidence Summary ({discoveredClues.length})
              </h2>

              {discoveredClues.length === 0 ? (
                <p className="mt-3 text-xs text-[#B7A6B8]">
                  No clues saved yet for this mission.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {discoveredClues.map((clue) => (
                    <div
                      key={clue.clueId}
                      className="rounded-xl border border-[#63476A]/60 bg-[#160F1D]/85 p-4"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[#F3CCDE]">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span>{clue.title}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
                        {clue.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {missionAchievements.length > 0 && (
              <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#FBF7FA]">
                  <Award className="h-4.5 w-4.5 text-[#D6A8C4]" />
                  Earned Milestones
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {missionAchievements.map((ach) => (
                    <span
                      key={ach.code}
                      className="rounded border border-[#D6A8C4]/50 bg-[#2D1D35] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE]"
                    >
                      {ACHIEVEMENT_CATALOG[ach.code]?.title ?? ach.code}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Next Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6">
              <div className="flex flex-wrap gap-3">
                {!isCompleted && (
                  <>
                    <Link
                      href={`/play/${mission.id}/simulation`}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
                    >
                      <Radar className="h-3.5 w-3.5" />
                      Back to Simulation
                    </Link>
                    <Link
                      href={`/play/${mission.id}/puzzles`}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                    >
                      <Puzzle className="h-3.5 w-3.5" />
                      Finish Puzzles
                    </Link>
                  </>
                )}

                {isCompleted && nextMissionId && nextMissionMeta && (
                  <Link
                    href={`/play/${nextMissionId}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                  >
                    Next Case: {nextMissionMeta.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/cases"
                  className="rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
                >
                  All Missions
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
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<ResultsLoadingFallback />}>
        <ResultsContent params={params} />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
