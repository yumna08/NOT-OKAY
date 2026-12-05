import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowRight, Lock, Radar } from "lucide-react";
import { PuzzleEngine } from "@/components/puzzles/PuzzleEngine";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { MissionStageNav } from "@/components/ui/MissionStageNav";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  getMissionById,
  getPublicMissionSummaries,
  toPublicMission,
} from "@/features/echo/services/scenario.service";
import { getAuthContext } from "@/lib/auth/session";
import {
  getServerPuzzlesByMission,
  toPublicPuzzle,
} from "@/lib/scoring/puzzle-registry";
import { getMissionDetailForPlayer } from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Verification Puzzles",
  description:
    "Verify your collected Not Okay evidence through interactive digital safety puzzles.",
};

function PuzzlesLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16 text-[#FBF7FA]">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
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
        <div className="relative mx-auto max-w-xl rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#FBF7FA]">
                Puzzles Unavailable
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
  const detail = await getMissionDetailForPlayer(caseId, userId, { isGuest });
  const missionSummaries = getPublicMissionSummaries();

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
          <div className="mt-6 flex flex-wrap gap-3">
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

  const mission = getMissionById(detail.data.id);
  if (!mission) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="relative mx-auto max-w-xl rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
          <CornerBrackets size="h-3 w-3" />
          <h1 className="text-xl font-bold text-[#FBF7FA]">Mission Not Found</h1>
          <Link
            href="/cases"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Missions
          </Link>
        </div>
      </main>
    );
  }

  let simulationDone = true;
  let cluesFound = 0;

  if (userId && !isGuest) {
    try {
      const overview = await getPlayerProgressOverview(userId, mission.id);
      const ov = overview.missions[0];
      cluesFound = ov?.investigation.discoveredCount ?? 0;
      const solvedCount = ov?.solvedPuzzleIds.length ?? 0;
      simulationDone =
        cluesFound >= mission.clues.length ||
        solvedCount > 0 ||
        detail.data.status === "completed";
    } catch {
      // Fall through cleanly if overview query fails transiently
    }
  }

  if (!simulationDone) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <MissionStageNav
            missionId={mission.id}
            activeStage="puzzles"
            puzzlesUnlocked={false}
            resultsUnlocked={false}
          />

          <section className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
            <CornerBrackets />
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
                <Lock className="h-5 w-5" />
              </span>
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#BA88AE]">
                  Step 2 Locked // Sequence Required
                </p>
                <h1 className="text-xl font-bold text-[#FBF7FA] sm:text-2xl">
                  Complete the Social Simulation First
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-[#B7A6B8]">
                  Collect all {mission.clues.length} digital safety clues inside{" "}
                  <strong className="text-[#F3CCDE]">{mission.title}</strong> (
                  {cluesFound} / {mission.clues.length} found) before unlocking
                  Step 2: Verification Puzzles.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/play/${mission.id}/simulation`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
              >
                <Radar className="h-4 w-4" />
                Continue Simulation
                <ArrowRight className="h-4 w-4" />
              </Link>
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

  const publicMission = toPublicMission(mission);
  const publicPuzzles = getServerPuzzlesByMission(mission.id).map(
    toPublicPuzzle
  );

  return (
    <div className="flex-1">
      <PuzzleEngine
        missionId={publicMission.id}
        missionTitle={publicMission.title}
        missionDescription={publicMission.description}
        educationalObjective={publicMission.educationalObjective}
        clueLeads={publicMission.clueLeads}
        initialPuzzles={publicPuzzles}
        missionSummaries={missionSummaries}
      />
    </div>
  );
}

export default function MissionPuzzlesPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<PuzzlesLoadingFallback />}>
        <PuzzlesContent params={params} />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
