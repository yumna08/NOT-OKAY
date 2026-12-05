import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import {
  CaseLibraryClient,
  type CaseLibraryCardItem,
} from "@/components/cases/CaseLibraryClient";
import {
  MissionTopNav,
  type MissionNavPlayer,
} from "@/components/cases/MissionTopNav";
import {
  getMissionById,
  toPublicMission,
} from "@/features/echo/services/scenario.service";
import { getAuthContext } from "@/lib/auth/session";
import { listMissionsForPlayer } from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Missions",
  description:
    "Interactive digital safety missions in the Not Okay investigation system.",
};

function CasesLoadingFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-[#160F1D] text-[#FBF7FA]">
      <header className="h-14 border-b border-[#63476A]/65 bg-[#160F1D]/92" />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B7A6B8]">
            Initializing Mission Console...
          </p>
        </div>
      </main>
    </div>
  );
}

async function CasesContent() {
  let cards: CaseLibraryCardItem[] = [];
  let player: MissionNavPlayer | null = null;
  let isRegisteredPlayer = false;
  let isGuest = false;
  let loadError: string | null = null;

  try {
    const ctx = await getAuthContext();
    const userId = ctx.isAuthenticated ? ctx.player.id : null;
    isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
    isRegisteredPlayer = Boolean(ctx.isAuthenticated && !isGuest);

    if (ctx.isAuthenticated) {
      player = {
        displayName: ctx.player.displayName,
        email: ctx.player.email,
        role: ctx.player.role,
        isGuest: ctx.player.isGuest,
        totalScore: ctx.player.totalScore,
      };
    }

    const missions = await listMissionsForPlayer(userId, { isGuest });
    const overview = isRegisteredPlayer
      ? await getPlayerProgressOverview(userId!, undefined, { isGuest: false })
      : null;

    cards = missions.map((mission) => {
      const ovMission = overview?.missions.find(
        (m) => m.missionId === mission.id
      );
      const rawMission =
        mission.accessible && mission.id === "mission-01"
          ? getMissionById(mission.id)
          : null;
      return {
        id: mission.id,
        slug: mission.slug,
        title: mission.title,
        description: mission.description,
        difficulty: mission.difficulty,
        estimatedDuration: mission.estimatedDuration,
        totalClues: mission.totalClues,
        discoveredCluesCount: ovMission
          ? ovMission.investigation.discoveredCount
          : null,
        puzzleCount: mission.puzzleIds.length,
        solvedPuzzleCount: ovMission ? ovMission.solvedPuzzleIds.length : null,
        status: mission.status,
        accessible: mission.accessible,
        score: mission.score,
        unlockRequirement: mission.unlockRequirement,
        clueLeads: rawMission ? toPublicMission(rawMission).clueLeads : undefined,
      };
    });
  } catch {
    loadError = "Unable to load mission access status right now.";
  }

  const clearedCount = cards.filter((c) => c.status === "completed").length;
  const totalCount = cards.length > 0 ? cards.length : 3;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#160F1D] text-[#FBF7FA]">
      {/* Subtle Ambient Rose / Plum Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(91,55,101,0.28),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(158,104,153,0.12),_transparent_50%)]"
      />

      <MissionTopNav player={player} />

      <main className="relative z-10 flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Mission Page Heading */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#63476A]/65 pb-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[#BA88AE]">
                INTERACTIVE DIGITAL SAFETY MISSIONS
              </p>
              <h1 className="text-3xl font-bold uppercase tracking-[0.14em] text-[#FBF7FA] sm:text-4xl">
                MISSIONS
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-[#63476A] bg-[#211629] px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F3CCDE] shadow-[0_0_18px_rgba(214,168,196,0.12)]">
                <span className="tabular-nums">
                  {clearedCount}/{totalCount}
                </span>{" "}
                CLEARED
              </div>
            </div>
          </header>

          {loadError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#D6A8C4]/50 bg-[#211629] p-6 text-[#FBF7FA]"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F3CCDE]" />
                <div>
                  <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-[#F3CCDE]">
                    Mission Console Unavailable
                  </h2>
                  <p className="mt-1 text-xs text-[#B7A6B8]">{loadError}</p>
                  <Link
                    href="/cases"
                    className="mt-4 inline-block rounded border border-[#63476A] bg-[#2D1D35] px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#FBF7FA] hover:border-[#D6A8C4]"
                  >
                    Retry
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <CaseLibraryClient
              items={cards}
              isRegisteredPlayer={isRegisteredPlayer}
              isGuest={isGuest}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function CasesPage() {
  return (
    <Suspense fallback={<CasesLoadingFallback />}>
      <CasesContent />
    </Suspense>
  );
}
