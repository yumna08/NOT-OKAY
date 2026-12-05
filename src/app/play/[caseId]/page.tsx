import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Lock } from "lucide-react";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import { MissionStepCards } from "@/components/play/MissionStepCards";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  GuestModeBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import {
  getMissionById,
  toPublicMission,
} from "@/features/echo/services/scenario.service";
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
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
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
        <div className="relative mx-auto max-w-xl rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#FBF7FA]">
                Mission Unavailable
              </h1>
              <p className="mt-1 text-xs text-rose-200">{loadError}</p>
            </div>
          </div>
          <div className="mt-5">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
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
    const isLocked = detail.code === "MISSION_LOCKED";
    return (
      <main className="flex-1 px-4 py-12">
        <div className="relative mx-auto max-w-xl rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 sm:p-8">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
              {isLocked ? (
                <Lock className="h-5 w-5" />
              ) : (
                <AlertCircle className="h-5 w-5" />
              )}
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#FBF7FA]">
                {isLocked ? "Mission Locked" : "Mission Not Found"}
              </h1>
              <p className="mt-1 text-sm text-[#B7A6B8]">{detail.message}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isLocked && isRegistered && (
              <UnlockMissionButton missionId={caseId} />
            )}
            {isLocked && !isRegistered && (
              <Link
                href={`/login?next=/play/${encodeURIComponent(caseId)}`}
                className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
              >
                Sign In to Continue
              </Link>
            )}
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Missions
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
    <main className="flex flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#BA88AE] hover:text-[#F3CCDE]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Missions
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#D6A8C4]">
                {trackMeta?.code ?? mission.id}
              </span>
              <h1 className="text-xl font-bold tracking-tight text-[#FBF7FA] sm:text-2xl">
                {mission.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MissionStatusBadge status={mission.status} />
            {(!ctx.isAuthenticated || isGuest) && <GuestModeBadge />}
          </div>
        </div>

        {/* 3-Step Progressive Mission Flow */}
        <MissionStepCards
          missionId={mission.id}
          missionStatus={mission.status}
          totalClues={mission.totalClues}
          totalPuzzles={mission.puzzleIds.length}
          serverDiscoveredCount={discoveredCount}
          serverSolvedPuzzleCount={solvedPuzzleCount}
          isRegistered={isRegistered}
          clueLeads={publicMission?.clueLeads ?? []}
        />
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
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<MissionLoadingFallback />}>
        <MissionBriefingContent params={params} />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
