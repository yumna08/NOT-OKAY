import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ChevronRight, Compass } from "lucide-react";
import {
  CaseLibraryClient,
  type CaseLibraryCardItem,
} from "@/components/cases/CaseLibraryClient";
import { GuestEntryButton } from "@/components/auth/GuestEntryButton";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { GuestModeBadge } from "@/components/ui/StatusBadge";
import { MISSION_TRACK_META } from "@/lib/achievements-ui";
import { getAuthContext } from "@/lib/auth/session";
import { listMissionsForPlayer } from "@/services/mission.service";
import { getPlayerProgressOverview } from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Missions & Cases",
  description:
    "Browse the Not Okay sequential cybersecurity investigation curriculum.",
};

function CasesLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Loading Not Okay missions...
        </p>
      </div>
    </main>
  );
}

async function CasesContent() {
  let cards: CaseLibraryCardItem[] = [];
  let isRegisteredPlayer = false;
  let isGuest = false;
  let loadError: string | null = null;

  try {
    const ctx = await getAuthContext();
    const userId = ctx.isAuthenticated ? ctx.player.id : null;
    isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
    isRegisteredPlayer = Boolean(ctx.isAuthenticated && !isGuest);

    const missions = await listMissionsForPlayer(userId, {
      isGuest,
    });
    const overview = isRegisteredPlayer
      ? await getPlayerProgressOverview(userId!, undefined, {
          isGuest: false,
        })
      : null;

    cards = missions.map((mission) => {
      const ovMission = overview?.missions.find(
        (m) => m.missionId === mission.id
      );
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
      };
    });
  } catch {
    loadError = "Unable to load mission access status right now.";
  }

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#F3CCDE]/70 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#5B3765]">
                <Compass className="h-3.5 w-3.5 text-[#9E6899]" />
                Not Okay Curriculum
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                Investigation Case Library
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#817382]">
                Explore realistic digital safety scenarios step by step. Inspect
                the simulated social feed for red flags, log evidence in your
                locker, and verify your findings through scenario puzzles.
              </p>
            </div>

            {!isRegisteredPlayer && (
              <div className="flex flex-col items-start gap-2 sm:items-end">
                {isGuest && <GuestModeBadge />}
                <div className="flex flex-wrap gap-2">
                  <GuestEntryButton
                    label="Continue as Guest"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#F7EDF3] px-3.5 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/60"
                  />
                  <Link
                    href="/login?next=/cases"
                    className="rounded-xl border border-[#D6A8C4] bg-white px-4 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E6899]"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            )}
          </div>

          {!loadError && cards.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#EADCE7] pt-5 text-xs">
              {cards.map((card, index) => (
                <div key={card.id} className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                      card.accessible
                        ? "bg-[#F7EDF3] text-[#5B3765]"
                        : "bg-[#FBF7FA] text-[#817382]"
                    }`}
                  >
                    <span className="text-[#9E6899]">
                      {MISSION_TRACK_META[card.id]?.code ?? `0${index + 1}`}
                    </span>
                    <span>{card.title}</span>
                  </span>
                  {index < cards.length - 1 && (
                    <ChevronRight className="h-3.5 w-3.5 text-[#BA88AE]" />
                  )}
                </div>
              ))}
            </div>
          )}
        </header>

        {loadError ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h2 className="text-base font-bold text-[#38263D]">
                  Mission progress unavailable
                </h2>
                <p className="mt-1 text-xs text-rose-800">{loadError}</p>
              </div>
            </div>
          </div>
        ) : (
          <CaseLibraryClient
            items={cards}
            isRegisteredPlayer={isRegisteredPlayer}
          />
        )}
      </div>
    </main>
  );
}

export default function CasesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<CasesLoadingFallback />}>
        <CasesContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
