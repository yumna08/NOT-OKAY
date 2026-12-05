import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Lock, Radar } from "lucide-react";
import {
  PuzzleWorkspace,
  type PuzzleCardEntry,
} from "@/components/puzzles/PuzzleWorkspace";
import { MissionStageNav } from "@/components/ui/MissionStageNav";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { GuestModeBadge } from "@/components/ui/StatusBadge";
import {
  getMissionById,
  toPublicMission,
} from "@/features/echo/services/scenario.service";
import { MISSION_TRACK_META } from "@/lib/achievements-ui";
import { getAuthContext } from "@/lib/auth/session";
import { getMissionDetailForPlayer } from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";
import { getPublicPuzzleForPlayer } from "@/services/puzzle.service";

export const metadata: Metadata = {
  title: "Verification Puzzles",
  description:
    "Verify your collected Not Okay evidence through interactive digital safety puzzles.",
};

function PuzzlesLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Loading verification puzzles...
        </p>
      </div>
    </main>
  );
}

async function PuzzlesContent({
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
    loadError = "Unable to load puzzle session right now.";
  }

  if (loadError || !ctx) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h1 className="text-lg font-bold text-[#38263D]">
                Puzzles Unavailable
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
          <div className="mt-6 flex flex-wrap gap-3">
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
  const rawMission = getMissionById(mission.id);
  const publicMission = rawMission ? toPublicMission(rawMission) : null;

  if (!isRegistered || !userId) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <MissionStageNav missionId={mission.id} activeStage="puzzles" />

          <section className="rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs sm:p-8">
            <GuestModeBadge />
            <h1 className="mt-4 text-2xl font-bold text-[#5B3765]">
              Sign in to unlock verification puzzles
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#817382]">
              Guest mode lets you investigate <strong>{mission.title}</strong>{" "}
              locally in the Not Okay simulation, while submitting verification
              puzzles, recording hints, and earning scores require a registered
              player account.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
              >
                Create Account
              </Link>
              <Link
                href={`/login?next=/play/${mission.id}/puzzles`}
                className="rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-5 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
              >
                Sign In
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
  let puzzleEntries: PuzzleCardEntry[] = [];
  let dataError: string | null = null;

  try {
    overview = await getPlayerProgressOverview(
      userId,
      mission.id,
      { isGuest: false }
    );
    puzzleEntries = await Promise.all(
      mission.puzzleIds.map(async (puzzleId) => {
        const res = await getPublicPuzzleForPlayer(
          puzzleId,
          userId,
          { isGuest: false }
        );
        if (!res.ok) {
          return {
            puzzleId,
            data: null,
            blockedCode: res.code,
            blockedMessage: res.message,
          };
        }
        return {
          puzzleId,
          data: res.data,
          blockedCode: null,
          blockedMessage: null,
        };
      })
    );
  } catch {
    dataError = "Unable to load mission puzzles right now.";
  }

  const missionOverview = overview?.missions[0];

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/play/${mission.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Mission Briefing
          </Link>
          <MissionStageNav missionId={mission.id} activeStage="puzzles" />
        </div>

        <header className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
            {trackMeta?.code ?? mission.id} &middot; Stage 2 Verification
            Puzzles
          </p>
          <h1 className="mt-1.5 text-2xl font-bold text-[#5B3765] sm:text-3xl">
            {mission.title}
          </h1>
          <p className="mt-2 text-sm text-[#817382]">
            Use the evidence you gathered inside the Not Okay simulation to
            verify the safest digital response.
          </p>
        </header>

        {dataError ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs"
          >
            <p className="text-sm font-bold text-[#38263D]">
              Unable to load puzzles
            </p>
            <p className="mt-1 text-xs text-rose-800">{dataError}</p>
          </div>
        ) : (
          <PuzzleWorkspace
            missionId={mission.id}
            missionTitle={mission.title}
            missionStatus={mission.status}
            discoveredCluesCount={
              missionOverview?.investigation.discoveredCount ?? 0
            }
            totalCluesCount={mission.totalClues}
            clueLeads={publicMission?.clueLeads ?? []}
            discoveredClueIds={
              missionOverview?.investigation.discoveredClueIds ?? []
            }
            entries={puzzleEntries}
            initialTotalScore={overview?.totalScore ?? ctx.player?.totalScore ?? 0}
          />
        )}
      </div>
    </main>
  );
}

export default function MissionPuzzlesPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<PuzzlesLoadingFallback />}>
        <PuzzlesContent params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
