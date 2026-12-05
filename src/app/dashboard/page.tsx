import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Compass,
  Lock,
  Puzzle,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  DifficultyBadge,
  GuestModeBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import {
  ACHIEVEMENT_CATALOG,
  formatShortDate,
  MISSION_TRACK_META,
} from "@/lib/achievements-ui";
import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import {
  listMissionsForPlayer,
  type MissionOverviewItem,
} from "@/services/mission.service";
import {
  getPlayerProgressOverview,
  type PlayerProgressOverview,
} from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Track your Not Okay investigation progress, active cases, and earned safety badges.",
};

function DashboardLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Loading your Not Okay dashboard...
        </p>
      </div>
    </main>
  );
}

async function DashboardContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch {
    loadError = "Unable to verify player profile right now.";
  }

  if (ctx && !ctx.isAuthenticated) {
    redirect("/login?next=/dashboard");
  }

  if (loadError || !ctx || !ctx.isAuthenticated) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3 text-rose-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#38263D]">
                Dashboard Unavailable
              </h1>
              <p className="mt-1 text-sm text-rose-800">
                {loadError ??
                  "Your session or database profile could not be loaded."}
              </p>
              <p className="mt-2 text-xs text-[#817382]">
                Verify that Supabase database migrations are applied and your
                session is active.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E6899]"
            >
              Return to Sign In
            </Link>
            <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2 text-xs font-semibold text-[#5B3765]" />
          </div>
        </div>
      </main>
    );
  }

  const { player } = ctx;

  if (player.isGuest) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#5B3765] p-6 text-white shadow-md sm:p-8">
            <div className="space-y-2">
              <GuestModeBadge />
              <h1 className="text-2xl font-bold">Guest Explorer Workspace</h1>
              <p className="max-w-xl text-sm text-[#F3CCDE]">
                You can explore Mission 01 locally inside the Not Okay
                simulation. Create a registered account to persist clues, solve
                puzzles, and unlock Missions 02 and 03.
              </p>
            </div>
            <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6A8C4]/40 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20" />
          </header>

          <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#9E6899]">
              Active Guest Policy
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#38263D]">
              <li>
                Accessible mission:{" "}
                <strong className="text-[#5B3765]">
                  {GUEST_ACCESS_POLICY.allowedMissionIds.join(", ")}
                </strong>
              </li>
              <li>
                Database persistence &amp; puzzle submissions:{" "}
                <strong>Disabled for guest accounts</strong>
              </li>
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9E6899]"
              >
                Explore Mission 01
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-5 py-2.5 text-sm font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
              >
                Register Full Account
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  let missions: MissionOverviewItem[] = [];
  let overview: PlayerProgressOverview | null = null;
  let dataError: string | null = null;

  try {
    const [loadedMissions, loadedOverview] = await Promise.all([
      listMissionsForPlayer(player.id),
      getPlayerProgressOverview(player.id),
    ]);
    missions = loadedMissions;
    overview = loadedOverview;
  } catch {
    dataError = "Unable to load mission progress right now.";
  }

  const totalPossibleClues = missions.reduce((sum, m) => sum + m.totalClues, 0);
  const discoveredCluesTotal = overview?.stats.discoveredCluesCount ?? 0;
  const completedMissionsCount = overview?.stats.completedMissionsCount ?? 0;
  const solvedPuzzlesCount = overview?.stats.solvedPuzzlesCount ?? 0;
  const overallProgressPct =
    missions.length > 0
      ? Math.round((completedMissionsCount / missions.length) * 100)
      : 0;

  const activeMission =
    missions.find((m) => m.accessible && m.status === "in_progress") ??
    missions.find((m) => m.accessible && m.status === "unlocked") ??
    missions.find((m) => m.accessible) ??
    null;

  const activityItems: Array<{
    id: string;
    label: string;
    sublabel: string;
    timestamp: string;
  }> = [];

  if (overview) {
    for (const mOverview of overview.missions) {
      const missionMeta = missions.find((m) => m.id === mOverview.missionId);
      const missionTitle = missionMeta?.title ?? mOverview.missionId;

      if (mOverview.completedAt) {
        activityItems.push({
          id: `complete-${mOverview.missionId}`,
          label: `Completed ${missionTitle}`,
          sublabel: `Mission Score: ${mOverview.score} pts`,
          timestamp: mOverview.completedAt,
        });
      }

      for (const clue of mOverview.investigation.discoveredClues) {
        activityItems.push({
          id: `clue-${clue.clueId}`,
          label: `Collected clue: ${clue.title}`,
          sublabel: missionTitle,
          timestamp: clue.discoveredAt,
        });
      }
    }

    for (const ach of overview.achievements) {
      activityItems.push({
        id: `ach-${ach.code}`,
        label: `Earned badge: ${ACHIEVEMENT_CATALOG[ach.code]?.title ?? ach.code}`,
        sublabel: ach.missionId ?? "Curriculum Milestone",
        timestamp: ach.unlockedAt,
      });
    }
  }

  activityItems.sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );
  const recentActivity = activityItems.slice(0, 6);
  const unlockedAchievementCodes = new Set(
    overview?.achievements.map((a) => a.code) ?? []
  );

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Hero Strip */}
        <header className="rounded-3xl bg-gradient-to-br from-[#5B3765] to-[#744880] p-6 text-white shadow-md sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#F3CCDE]">
                  <Shield className="h-3.5 w-3.5" />
                  {player.role === "admin"
                    ? "Administrator"
                    : "Not Okay Investigator"}
                </span>
                {player.email && (
                  <span className="text-xs text-[#F3CCDE]/85">
                    {player.email}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, {player.displayName || "Investigator"}
              </h1>
              <p className="max-w-2xl text-sm text-[#F3CCDE]/90">
                Monitor your Not Okay evidence discoveries, verification
                puzzles, and active digital safety cases.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/cases"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]"
              >
                <Compass className="h-3.5 w-3.5" />
                Missions
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <User className="h-3.5 w-3.5" />
                Profile
              </Link>
              <Link
                href="/resources"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Resources
              </Link>
            </div>
          </div>

          {!dataError && (
            <div className="mt-6 border-t border-white/15 pt-5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-[#F3CCDE]">
                  Curriculum Completion ({completedMissionsCount} of{" "}
                  {missions.length} missions)
                </span>
                <span className="font-bold text-white">
                  {overallProgressPct}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#F3CCDE] transition-all"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {dataError ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h2 className="text-base font-bold text-[#38263D]">
                  Unable to load mission progress from Supabase
                </h2>
                <p className="mt-1 text-xs text-rose-800">{dataError}</p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* KPI Stats */}
            <section
              aria-label="Progress summary"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-2xl border border-[#EADCE7] border-l-4 border-l-[#5B3765] bg-white p-5 shadow-xs">
                <p className="text-xs font-medium text-[#817382]">
                  Verified Total Score
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#5B3765]">
                  {overview?.totalScore ?? player.totalScore} pts
                </p>
              </div>
              <div className="rounded-2xl border border-[#EADCE7] border-l-4 border-l-[#9E6899] bg-white p-5 shadow-xs">
                <p className="text-xs font-medium text-[#817382]">
                  Clues Discovered
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#38263D]">
                  {discoveredCluesTotal}{" "}
                  <span className="text-sm font-normal text-[#817382]">
                    / {totalPossibleClues}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-[#EADCE7] border-l-4 border-l-[#BA88AE] bg-white p-5 shadow-xs">
                <p className="text-xs font-medium text-[#817382]">
                  Puzzles Verified
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#38263D]">
                  {solvedPuzzlesCount}
                </p>
              </div>
              <div className="rounded-2xl border border-[#EADCE7] border-l-4 border-l-[#D6A8C4] bg-white p-5 shadow-xs">
                <p className="text-xs font-medium text-[#817382]">
                  Badges Earned
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#38263D]">
                  {overview?.stats.achievementsCount ?? 0}
                </p>
              </div>
            </section>

            {/* Continue Learning + Recent Activity */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs lg:col-span-7 sm:p-7">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E6899]">
                  <Sparkles className="h-4 w-4" />
                  Active Case Spotlight
                </div>

                {activeMission ? (
                  <div className="mt-4 space-y-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase text-[#9E6899]">
                        {MISSION_TRACK_META[activeMission.id]?.code ??
                          activeMission.id}
                      </span>
                      <MissionStatusBadge status={activeMission.status} />
                      <DifficultyBadge difficulty={activeMission.difficulty} />
                    </div>

                    <div>
                      <h2 className="text-2xl font-bold text-[#5B3765]">
                        {activeMission.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#817382]">
                        {activeMission.description}
                      </p>
                    </div>

                    {(() => {
                      const ov = overview?.missions.find(
                        (m) => m.missionId === activeMission.id
                      );
                      const cluePct =
                        ov?.investigation.completionPercentage ?? 0;
                      const clueCount = ov?.investigation.discoveredCount ?? 0;
                      return (
                        <div className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
                          <div className="flex items-center justify-between text-xs font-medium text-[#38263D]">
                            <span>
                              Evidence Collected: {clueCount} /{" "}
                              {activeMission.totalClues} clues
                            </span>
                            <span className="font-semibold text-[#5B3765]">
                              {cluePct}%
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EADCE7]">
                            <div
                              className="h-full rounded-full bg-[#9E6899]"
                              style={{ width: `${cluePct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap gap-3 pt-1">
                      <Link
                        href={`/play/${activeMission.id}/simulation`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899]"
                      >
                        Open Social Simulation
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/play/${activeMission.id}/puzzles`}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-4 py-2.5 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]"
                      >
                        <Puzzle className="h-3.5 w-3.5" />
                        Verification Puzzles
                      </Link>
                      <Link
                        href={`/play/${activeMission.id}`}
                        className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-[#817382] hover:text-[#5B3765]"
                      >
                        Read Briefing
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[#817382]">
                    No unlocked missions found yet. Visit the{" "}
                    <Link
                      href="/cases"
                      className="font-semibold text-[#5B3765] underline"
                    >
                      Case Library
                    </Link>{" "}
                    to initialize Mission 01.
                  </p>
                )}
              </div>

              {/* Recent Activity */}
              <div className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E6899]">
                    <Clock className="h-4 w-4" />
                    Recent Activity
                  </div>
                  <Link
                    href="/profile"
                    className="text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
                  >
                    Full history &rarr;
                  </Link>
                </div>

                {recentActivity.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-[#EADCE7] bg-[#FBF7FA] p-6 text-center">
                    <p className="text-sm font-medium text-[#38263D]">
                      No recorded activity yet
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                      Collect clues inside the Not Okay simulation or solve a
                      puzzle to build your verified timeline.
                    </p>
                  </div>
                ) : (
                  <ol className="relative mt-5 space-y-4 border-l-2 border-[#EADCE7] pl-4">
                    {recentActivity.map((item) => (
                      <li key={item.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#9E6899]"
                        />
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#38263D]">
                              {item.label}
                            </p>
                            <p className="mt-0.5 text-[#817382]">
                              {item.sublabel}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] text-[#817382]">
                            {formatShortDate(item.timestamp)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>

            {/* Missions Quick Status Strip */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#5B3765]">
                  Mission Track Status
                </h2>
                <Link
                  href="/cases"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E6899] hover:text-[#5B3765]"
                >
                  Open Case Library
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {missions.map((mission) => {
                  const progressMission = overview?.missions.find(
                    (m) => m.missionId === mission.id
                  );
                  const discovered =
                    progressMission?.investigation.discoveredCount ?? 0;

                  return (
                    <div
                      key={mission.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#EADCE7] bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase text-[#9E6899]">
                            {MISSION_TRACK_META[mission.id]?.code ?? mission.id}
                          </span>
                          <MissionStatusBadge status={mission.status} />
                        </div>

                        <h3 className="mt-2.5 text-base font-bold text-[#38263D]">
                          {mission.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#817382]">
                          {MISSION_TRACK_META[mission.id]?.focusTag ??
                            mission.description}
                        </p>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-[#EADCE7] pt-4">
                        <div className="flex items-center justify-between text-xs text-[#38263D]">
                          <span>
                            Clues: {discovered} / {mission.totalClues}
                          </span>
                          <span className="font-semibold text-[#5B3765]">
                            {mission.score} pts
                          </span>
                        </div>

                        {mission.accessible ? (
                          <Link
                            href={`/play/${mission.id}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F7EDF3] px-3.5 py-2 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#5B3765] hover:text-white"
                          >
                            {mission.status === "completed"
                              ? "View Results"
                              : "Open Briefing"}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-[11px] text-[#817382]">
                              {mission.unlockRequirement ??
                                "Complete the previous mission to unlock."}
                            </p>
                            <UnlockMissionButton missionId={mission.id} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Achievements Summary */}
            <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-[#9E6899]" />
                  <h2 className="text-lg font-bold text-[#5B3765]">
                    Safety Badges
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-[#817382]">
                    {unlockedAchievementCodes.size} /{" "}
                    {Object.keys(ACHIEVEMENT_CATALOG).length} unlocked
                  </span>
                  <Link
                    href="/profile"
                    className="text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
                  >
                    See all in Profile &rarr;
                  </Link>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(ACHIEVEMENT_CATALOG).map(([code, meta]) => {
                  const unlocked = unlockedAchievementCodes.has(code);
                  return (
                    <div
                      key={code}
                      className={`rounded-2xl border p-4 ${
                        unlocked
                          ? "border-[#D6A8C4] bg-[#F3CCDE]/40"
                          : "border-[#EADCE7] bg-[#FBF7FA] opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
                            unlocked
                              ? "bg-[#5B3765] text-white"
                              : "bg-[#F7EDF3] text-[#817382]"
                          }`}
                        >
                          {unlocked ? (
                            <Award className="h-4 w-4" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E6899]">
                          {unlocked ? "Earned" : "Locked"}
                        </span>
                      </div>
                      <h3 className="mt-3 text-xs font-bold text-[#38263D]">
                        {meta.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#817382]">
                        {meta.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<DashboardLoadingFallback />}>
        <DashboardContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
